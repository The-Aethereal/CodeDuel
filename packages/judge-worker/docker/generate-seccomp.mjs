// Derives seccomp.json from Docker's default profile:
//   https://github.com/moby/profiles/blob/main/seccomp/default.json
// Usage: node generate-seccomp.mjs <default.json>
//
// The default is an allowlist meant for arbitrary services. A judged program needs no network, no
// IPC, no namespaces and no privileged operation, so all of that goes.
import { readFileSync, writeFileSync } from 'node:fs';

const DENY = [
  // Network. Containers have none anyway; this also removes the protocol code as kernel attack surface.
  // socketpair stays: it is AF_UNIX only and runtimes use it for in-process wakeups.
  'socket', 'socketcall', 'connect', 'bind', 'listen', 'accept', 'accept4', 'getpeername', 'sendmmsg', 'recvmmsg',
  'recvmmsg_time64',
  // Looking into or tampering with other processes, first of all the runner.
  'ptrace', 'process_vm_readv', 'process_vm_writev', 'process_madvise', 'process_mrelease', 'pidfd_getfd', 'kcmp',
  // Namespaces, mounts and kernel-wide facilities.
  'mount', 'umount', 'umount2', 'mount_setattr', 'move_mount', 'open_tree', 'fsopen', 'fsconfig', 'fsmount', 'fspick',
  'listmount', 'statmount', 'setns', 'unshare', 'pivot_root', 'chroot', 'bpf', 'perf_event_open', 'keyctl', 'add_key',
  'request_key', 'userfaultfd', 'io_uring_setup', 'io_uring_enter', 'io_uring_register', 'name_to_handle_at',
  'open_by_handle_at', 'fanotify_init', 'fanotify_mark', 'memfd_secret', 'personality', 'modify_ldt', 'seccomp',
  'remap_file_pages', 'vmsplice', 'syslog', 'quotactl', 'quotactl_fd',
  // Legacy AIO draws on a host-wide limit (fs.aio-max-nr).
  'io_setup', 'io_submit', 'io_destroy', 'io_cancel', 'io_getevents', 'io_pgetevents', 'io_pgetevents_time64',
  // SysV and POSIX IPC objects outlive the process that made them and would leak into the next test.
  'ipc', 'shmget', 'shmat', 'shmdt', 'shmctl', 'msgget', 'msgsnd', 'msgrcv', 'msgctl', 'semget', 'semop', 'semctl',
  'semtimedop', 'semtimedop_time64', 'mq_open', 'mq_unlink', 'mq_notify', 'mq_getsetattr', 'mq_timedsend',
  'mq_timedsend_time64', 'mq_timedreceive', 'mq_timedreceive_time64',
];
const ARCHES = new Set(['amd64', 'arm64']);

const source = process.argv[2];
if (!source) {
  console.error('Usage: node generate-seccomp.mjs <path to moby default.json>');
  process.exit(1);
}
const base = JSON.parse(readFileSync(source, 'utf8'));
const deny = new Set(DENY);

const syscalls = base.syscalls.flatMap((rule) => {
  const { includes = {}, excludes = {} } = rule;
  // All capabilities are dropped, so rules conditional on one never apply, and rules that apply in
  // the absence of one always do.
  if (includes.caps?.length) return [];
  if (includes.arches && !includes.arches.some((a) => ARCHES.has(a))) return [];
  // Docker also permits TIPC socket pairs, which nothing here has a use for.
  if (rule.names.includes('socketpair') && rule.args?.[0]?.value !== 1) return [];
  const names = rule.names.filter((n) => !deny.has(n));
  if (names.length === 0) return [];
  return [
    {
      names,
      action: rule.action,
      ...(rule.errnoRet !== undefined ? { errnoRet: rule.errnoRet } : {}),
      ...(rule.args?.length ? { args: rule.args } : {}),
      ...(includes.arches ? { includes: { arches: includes.arches.filter((a) => ARCHES.has(a)) } } : {}),
      ...(excludes.arches ? { excludes: { arches: excludes.arches } } : {}),
    },
  ];
});

const profile = {
  defaultAction: base.defaultAction,
  defaultErrnoRet: base.defaultErrnoRet,
  // No 32-bit sub-architectures: their separate syscall tables are a classic way around filters.
  archMap: ['SCMP_ARCH_X86_64', 'SCMP_ARCH_AARCH64'].map((architecture) => ({ architecture, subArchitectures: [] })),
  syscalls,
};
writeFileSync(new URL('seccomp.json', import.meta.url), `${JSON.stringify(profile, null, 1)}\n`);
console.log(`seccomp.json: ${syscalls.length} rules, ${syscalls.flatMap((s) => s.names).length} syscalls`);
