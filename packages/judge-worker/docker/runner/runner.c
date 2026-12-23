/*
 * PID 1 of every judge sandbox.
 *
 * The worker opens one container per program and drives it over the attached stdin/stdout, so a
 * hundred tests cost one container start. Being PID 1 is a security property, not a convenience:
 * the kernel drops signals sent to a namespace's init from inside it, so the untrusted program,
 * which runs under the same uid, cannot kill or stop us. That only holds for signals without a
 * handler, hence no signal handlers anywhere in this file; time is tracked with poll() deadlines
 * and child exits with a pidfd.
 *
 * Frames in both directions: u8 type, u32 length (little endian), payload.
 *
 *   worker -> runner
 *     P  u32 mode, u32 path length, path, bytes           write a file into the work directory
 *     G  path                                             read a file back
 *     X  struct exec_header, argv and env as NUL-terminated strings, stdin bytes
 *   runner -> worker
 *     H  u32 protocol version                             sent once, when ready
 *     O  bytes (stdout, or file contents)    S  bytes (stderr)
 *     R  struct exec_result                  K  empty (done)    E  message (request failed)
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <ftw.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#define PROTOCOL_VERSION 1
#define WORKDIR "/box"
#define MAX_STRINGS (256 * 1024)
#define MAX_ARGS 256
#define MAX_KEPT 16

enum { FLAG_CPU = 1, FLAG_WALL = 2, FLAG_OOM = 4, FLAG_OUTPUT = 8 };
enum { EXEC_KEEP_FILES = 1 };

struct exec_header {
    uint32_t cpu_ms, wall_ms, stdout_limit, stderr_limit;
    uint32_t stack_kb, file_kb, open_files, options;
    uint32_t argc, envc, strings_len;
};

struct exec_result {
    int32_t exit_code, signal;
    uint32_t cpu_ms, wall_ms, max_rss_kb, flags;
    int32_t spawn_errno;
};

static int64_t lifetime_end;
static unsigned char iobuf[64 * 1024];

/* Outgoing frame. Kept small and non-blocking so a slow reader throttles the program under test
 * instead of growing our memory. */
static unsigned char outbuf[5 + 64 * 1024];
static size_t out_len, out_off;

/* Files placed by the worker; everything else is wiped after a run. */
static char *kept[MAX_KEPT];
static int kept_count;

static int64_t now_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (int64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
}

/* Exiting takes the whole PID namespace, and with it the container, down. */
static _Noreturn void die(int code) { _exit(code); }

static int lifetime_left(void) {
    int64_t left = lifetime_end - now_ms();
    if (left <= 0) die(3);
    return left > 1000000 ? 1000000 : (int)left;
}

/* ---- protocol ---------------------------------------------------------------------------- */

static void read_full(void *dst, size_t n) {
    unsigned char *p = dst;
    while (n > 0) {
        struct pollfd fd = {.fd = 0, .events = POLLIN};
        if (poll(&fd, 1, lifetime_left()) <= 0) continue;
        ssize_t got = read(0, p, n);
        if (got == 0) die(0); /* worker is gone */
        if (got < 0) {
            if (errno == EINTR || errno == EAGAIN) continue;
            die(4);
        }
        p += got;
        n -= (size_t)got;
    }
}


/* Writes as much of the pending frame as the pipe takes. */
static void pump_out(void) {
    while (out_off < out_len) {
        ssize_t w = write(1, outbuf + out_off, out_len - out_off);
        if (w > 0) {
            out_off += (size_t)w;
        } else {
            if (w < 0 && errno == EINTR) continue;
            if (w < 0 && errno == EAGAIN) return;
            die(4);
        }
    }
    out_off = out_len = 0;
}

static void flush_out(void) {
    for (pump_out(); out_len > 0; pump_out()) {
        struct pollfd fd = {.fd = 1, .events = POLLOUT};
        poll(&fd, 1, lifetime_left());
    }
}

/* Caller must make sure nothing is pending. */
static void queue_frame(char type, const void *data, uint32_t n) {
    outbuf[0] = (unsigned char)type;
    memcpy(outbuf + 1, &n, 4);
    if (n > 0) memcpy(outbuf + 5, data, n);
    out_len = 5 + n;
    out_off = 0;
    pump_out();
}

static void send_frame(char type, const void *data, uint32_t n) {
    flush_out();
    queue_frame(type, data, n);
    flush_out();
}

static void send_error(const char *what) {
    char msg[256];
    const char *why = strerror(errno);
    size_t a = strnlen(what, 100), b = strnlen(why, 100);
    memcpy(msg, what, a);
    memcpy(msg + a, ": ", 2);
    memcpy(msg + a + 2, why, b);
    send_frame('E', msg, (uint32_t)(a + 2 + b));
}

static int write_all(int fd, const unsigned char *p, size_t n) {
    while (n > 0) {
        ssize_t w = write(fd, p, n);
        if (w < 0 && errno == EINTR) continue;
        if (w <= 0) return -1;
        p += w;
        n -= (size_t)w;
    }
    return 0;
}

/* Copies n bytes from the worker into fd. Always consumes all of them, to stay in sync. */
static int receive_into(int fd, size_t n) {
    int failed = fd < 0, saved = errno;
    while (n > 0) {
        size_t chunk = n < sizeof iobuf ? n : sizeof iobuf;
        read_full(iobuf, chunk);
        n -= chunk;
        if (!failed && write_all(fd, iobuf, chunk) < 0) {
            failed = 1;
            saved = errno;
        }
    }
    errno = saved;
    return failed ? -1 : 0;
}

/* ---- files ------------------------------------------------------------------------------- */

static void keep(const char *path) {
    for (int i = 0; i < kept_count; i++)
        if (strcmp(kept[i], path) == 0) return;
    if (kept_count < MAX_KEPT) kept[kept_count++] = strdup(path);
}

static void handle_put(uint32_t len) {
    uint32_t head[2];
    char path[256];
    if (len < sizeof head) die(5);
    read_full(head, sizeof head);
    len -= sizeof head;
    if (head[1] >= sizeof path || head[1] > len) die(5);
    read_full(path, head[1]);
    path[head[1]] = 0;
    len -= head[1];

    unlink(path);
    int fd = open(path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    int failed = receive_into(fd, len) < 0;
    if (!failed && fchmod(fd, head[0] & 0777) < 0) failed = 1;
    int saved = errno;
    if (fd >= 0) close(fd);
    errno = saved;
    if (failed) {
        send_error("cannot write file");
    } else {
        keep(path);
        send_frame('K', NULL, 0);
    }
}

static void handle_get(uint32_t len) {
    char path[256];
    struct stat st;
    if (len >= sizeof path) die(5);
    read_full(path, len);
    path[len] = 0;

    /* A hostile compile could leave a FIFO or a symlink here; only take plain files. */
    int fd = open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC);
    if (fd < 0) {
        send_error("cannot open file");
        return;
    }
    if (fstat(fd, &st) < 0 || !S_ISREG(st.st_mode)) {
        errno = EINVAL;
        send_error("not a regular file");
    } else {
        ssize_t n;
        while ((n = read(fd, iobuf, sizeof iobuf)) > 0) send_frame('O', iobuf, (uint32_t)n);
        if (n < 0) send_error("cannot read file");
        else send_frame('K', NULL, 0);
    }
    close(fd);
}

static int wipe_entry(const char *path, const struct stat *st, int type, struct FTW *ftw) {
    (void)st;
    if (ftw->level == 0) return 0;
    for (int i = 0; i < kept_count; i++)
        if (strcmp(path + sizeof WORKDIR, kept[i]) == 0) return 0;
    if (type == FTW_DP || type == FTW_D || type == FTW_DNR) rmdir(path);
    else unlink(path);
    return 0;
}

/* ---- running programs -------------------------------------------------------------------- */

static long oom_kills(void) {
    static const char *files[] = {"/sys/fs/cgroup/memory.events",
                                  "/sys/fs/cgroup/memory/memory.oom_control"};
    for (int i = 0; i < 2; i++) {
        char buf[1024];
        int fd = open(files[i], O_RDONLY | O_CLOEXEC);
        if (fd < 0) continue;
        ssize_t n = read(fd, buf, sizeof buf - 1);
        close(fd);
        if (n <= 0) continue;
        buf[n] = 0;
        char *hit = strstr(buf, "oom_kill ");
        if (hit) return strtol(hit + 9, NULL, 10);
    }
    return 0;
}

static void limit(int what, rlim_t soft, rlim_t hard) {
    struct rlimit now, want = {soft, hard};
    if (getrlimit(what, &now) == 0 && now.rlim_max != RLIM_INFINITY) {
        if (want.rlim_max > now.rlim_max) want.rlim_max = now.rlim_max;
        if (want.rlim_cur > want.rlim_max) want.rlim_cur = want.rlim_max;
    }
    setrlimit(what, &want);
}

static _Noreturn void run_child(const struct exec_header *h, char **argv, char **envp, int in,
                                int out, int err, int status) {
    /* Our own non-dumpable flag was inherited and makes /proc/self root-owned. No untrusted
     * process is alive yet, so lifting it here exposes nothing. */
    prctl(PR_SET_DUMPABLE, 1);
    int adj = open("/proc/self/oom_score_adj", O_WRONLY | O_CLOEXEC);
    if (adj >= 0) {
        /* The kernel must pick the program, never the runner. */
        if (write(adj, "1000", 4) < 0) { /* best effort */ }
        close(adj);
    }
    setsid();
    if (dup2(in, 0) < 0 || dup2(out, 1) < 0 || dup2(err, 2) < 0) goto fail;

    /* Backstop only: the parent measures CPU time in milliseconds. */
    rlim_t cpu = h->cpu_ms / 1000 + 2;
    limit(RLIMIT_CPU, cpu, cpu + 1);
    limit(RLIMIT_FSIZE, (rlim_t)h->file_kb * 1024, (rlim_t)h->file_kb * 1024);
    limit(RLIMIT_NOFILE, h->open_files, h->open_files);
    limit(RLIMIT_STACK, (rlim_t)h->stack_kb * 1024, (rlim_t)h->stack_kb * 1024);
    /* One, not zero: when the host pipes core dumps to a handler (apport, systemd-coredump, WSL)
     * the kernel ignores a zero limit and dumps anyway, which keeps a crashing program alive for
     * seconds. One is its documented "no dump, not even to a pipe". */
    limit(RLIMIT_CORE, 1, 1);
    /* RLIMIT_NPROC is per uid across all containers of the host; the pids cgroup does that job. */

    execve(argv[0], argv, envp);
fail:;
    int e = errno;
    if (write(status, &e, sizeof e) < 0) { /* the parent sees exit code 127 */ }
    _exit(127);
}

struct child {
    pid_t pid;
    int exited, status;
    int64_t cpu_us;
    long max_rss_kb;
};

static int64_t tv_us(struct timeval t) { return (int64_t)t.tv_sec * 1000000 + t.tv_usec; }

/* Kills every process but us and reaps them all, so nothing carries over into the next test.
 * kill(-1) is atomic with respect to fork, which is what beats a fork bomb. */
static void kill_everything(struct child *c) {
    for (;;) {
        int status;
        struct rusage ru;
        kill(-1, SIGKILL);
        pid_t pid = wait4(-1, &status, __WALL, &ru);
        if (pid < 0) {
            if (errno == EINTR) continue;
            return; /* ECHILD: we are alone */
        }
        /* Orphans land here too, so CPU time hidden in daemonised children is still charged. */
        c->cpu_us += tv_us(ru.ru_utime) + tv_us(ru.ru_stime);
        if (ru.ru_maxrss > c->max_rss_kb) c->max_rss_kb = ru.ru_maxrss;
        if (pid == c->pid) {
            c->exited = 1;
            c->status = status;
        }
    }
}

struct stream {
    int fd;
    char type;
    uint32_t left;
};

/* Forwards one chunk. Returns 1 when the program wrote more than it may. */
static int forward(struct stream *s) {
    ssize_t n = read(s->fd, iobuf, sizeof iobuf);
    if (n < 0 && (errno == EINTR || errno == EAGAIN)) return 0;
    if (n <= 0) {
        close(s->fd);
        s->fd = -1;
        return 0;
    }
    uint32_t take = (uint32_t)n < s->left ? (uint32_t)n : s->left;
    s->left -= take;
    if (take > 0) queue_frame(s->type, iobuf, take);
    return take < (uint32_t)n;
}

static void supervise(const struct exec_header *h, struct child *c, int out, int err,
                      struct exec_result *res) {
    struct stream so = {out, 'O', h->stdout_limit}, se = {err, 'S', h->stderr_limit};
    int64_t start = now_ms();
    clockid_t cpu_clock;
    int has_clock = clock_getcpuclockid(c->pid, &cpu_clock) == 0;
    int pidfd = (int)syscall(SYS_pidfd_open, c->pid, 0);
    int done = 0;

    while (!done || so.fd >= 0 || se.fd >= 0) {
        int stop = 0;
        int64_t wait_ms = lifetime_left();
        if (!done) {
            int64_t wall_left = h->wall_ms - (now_ms() - start);
            int64_t cpu_left = wall_left;
            struct timespec ts;
            if (has_clock && clock_gettime(cpu_clock, &ts) == 0)
                cpu_left = h->cpu_ms - ((int64_t)ts.tv_sec * 1000 + ts.tv_nsec / 1000000);
            if (cpu_left < 0) {
                res->flags |= FLAG_CPU;
                stop = 1;
            } else if (wall_left <= 0) {
                res->flags |= FLAG_WALL;
                stop = 1;
            }
            int64_t next = (cpu_left < wall_left ? cpu_left : wall_left) + 1;
            if (next < wait_ms) wait_ms = next;
            /* Without pidfds (some alternative runtimes) fall back to looking every few ms. */
            if (pidfd < 0 && wait_ms > 5) wait_ms = 5;
        }

        int pending = out_len > 0;
        struct pollfd fds[] = {
            {.fd = 0, .events = 0}, /* POLLHUP: the worker died */
            {.fd = pending ? 1 : -1, .events = POLLOUT},
            {.fd = pending ? -1 : so.fd, .events = POLLIN},
            {.fd = pending ? -1 : se.fd, .events = POLLIN},
            {.fd = done ? -1 : pidfd, .events = POLLIN},
        };
        if (!stop) poll(fds, 5, (int)wait_ms);
        if (fds[0].revents & (POLLHUP | POLLERR)) die(0);
        if (fds[1].revents) pump_out();
        if (fds[2].revents && forward(&so)) {
            res->flags |= FLAG_OUTPUT;
            stop = 1;
        }
        /* Excess stderr is dropped silently: compilers may warn as much as they like. */
        if (fds[3].revents && out_len == 0) forward(&se);

        if (!done && (stop || fds[4].revents || pidfd < 0)) {
            siginfo_t info = {0};
            int gone = waitid(P_PID, (id_t)c->pid, &info, WEXITED | WNOHANG | WNOWAIT) == 0 &&
                       info.si_pid == c->pid;
            if (stop || gone) {
                res->wall_ms = (uint32_t)(now_ms() - start);
                kill_everything(c);
                done = 1; /* all writers are dead, so both pipes reach EOF */
            }
        }
    }
    if (pidfd >= 0) close(pidfd);
}

static int split_strings(char *buf, size_t len, uint32_t argc, uint32_t envc, char **argv,
                         char **envp) {
    if (argc == 0 || argc >= MAX_ARGS || envc >= MAX_ARGS || len == 0 || buf[len - 1] != 0) return -1;
    char *p = buf, *end = buf + len;
    for (uint32_t i = 0; i < argc + envc; i++) {
        if (p >= end) return -1;
        if (i < argc) argv[i] = p;
        else envp[i - argc] = p;
        p += strlen(p) + 1;
    }
    argv[argc] = NULL;
    envp[envc] = NULL;
    return 0;
}

static void handle_exec(uint32_t len) {
    static char strings[MAX_STRINGS];
    static char *argv[MAX_ARGS], *envp[MAX_ARGS];
    struct exec_header h;
    struct exec_result res = {0};
    struct child c = {0};
    int out[2] = {-1, -1}, err[2] = {-1, -1}, status[2] = {-1, -1};

    if (len < sizeof h) die(5);
    read_full(&h, sizeof h);
    len -= sizeof h;
    if (h.strings_len > sizeof strings || h.strings_len > len) die(5);
    read_full(strings, h.strings_len);
    len -= h.strings_len;
    if (split_strings(strings, h.strings_len, h.argc, h.envc, argv, envp) < 0) die(5);

    /* stdin is a file, not a pipe: a program that never reads it cannot block us. */
    int in = memfd_create("stdin", MFD_CLOEXEC);
    if (receive_into(in, len) < 0 || lseek(in, 0, SEEK_SET) < 0) {
        send_error("cannot store stdin");
        goto cleanup;
    }
    if (pipe2(out, O_CLOEXEC) < 0 || pipe2(err, O_CLOEXEC) < 0 || pipe2(status, O_CLOEXEC) < 0) {
        send_error("cannot create pipes");
        goto cleanup;
    }

    long oom_before = oom_kills();
    c.pid = fork();
    if (c.pid < 0) {
        send_error("cannot fork");
        goto cleanup;
    }
    if (c.pid == 0) run_child(&h, argv, envp, in, out[1], err[1], status[1]);
    close(out[1]);
    close(err[1]);
    close(status[1]);
    out[1] = err[1] = status[1] = -1;
    /* Returns as soon as exec succeeded (close-on-exec) or failed (errno). */
    if (read(status[0], &res.spawn_errno, sizeof res.spawn_errno) != sizeof res.spawn_errno)
        res.spawn_errno = 0;

    supervise(&h, &c, out[0], err[0], &res);
    out[0] = err[0] = -1;

    if (oom_kills() > oom_before) res.flags |= FLAG_OOM;
    res.exit_code = WIFEXITED(c.status) ? WEXITSTATUS(c.status) : -1;
    res.signal = WIFSIGNALED(c.status) ? WTERMSIG(c.status) : 0;
    res.cpu_ms = (uint32_t)(c.cpu_us / 1000);
    res.max_rss_kb = (uint32_t)c.max_rss_kb;
    if (!(h.options & EXEC_KEEP_FILES)) nftw(WORKDIR, wipe_entry, 16, FTW_DEPTH | FTW_PHYS);
    send_frame('R', &res, sizeof res);

cleanup:
    if (in >= 0) close(in);
    for (int i = 0; i < 2; i++) {
        if (out[i] >= 0) close(out[i]);
        if (err[i] >= 0) close(err[i]);
        if (status[i] >= 0) close(status[i]);
    }
}

int main(int argc, char **argv) {
    int64_t lifetime_s = argc > 1 ? strtol(argv[1], NULL, 10) : 0;
    if (lifetime_s <= 0) lifetime_s = 60;
    lifetime_end = now_ms() + lifetime_s * 1000;

    /* Same-uid programs could otherwise ptrace us or open our protocol pipes through /proc/1/fd. */
    if (prctl(PR_SET_DUMPABLE, 0) < 0 || getpid() != 1 || getuid() == 0) die(6);
    if (chdir(WORKDIR) < 0 || fcntl(1, F_SETFL, O_NONBLOCK) < 0) die(6);
    umask(0);

    uint32_t version = PROTOCOL_VERSION;
    send_frame('H', &version, sizeof version);
    for (;;) {
        unsigned char head[5];
        uint32_t len;
        read_full(head, sizeof head);
        memcpy(&len, head + 1, 4);
        switch (head[0]) {
        case 'P': handle_put(len); break;
        case 'G': handle_get(len); break;
        case 'X': handle_exec(len); break;
        default: die(5);
        }
    }
}
