# syntax=docker/dockerfile:1
#
# Every sandbox image is a target of this file, so they share the runner build and the Debian base
# layer. Build them with `npm run judge:images`.
#
# Toolchains are copied out of the official images into a slim base: deleting files in a child
# layer would not make the image any smaller. The runner goes in last everywhere, so changing it does
# not rebuild the toolchains.

FROM gcc:13-bookworm AS runner
COPY runner/runner.c /src/
RUN gcc -std=gnu17 -Os -static -s -Wall -Wextra -Werror -o /runner /src/runner.c

FROM debian:bookworm-slim AS base
# Mount point for the tmpfs work directory; the root filesystem is read-only at run time.
RUN mkdir /box && chown 10001:10001 /box
USER 10001:10001
WORKDIR /box
ENV HOME=/box TMPDIR=/box LANG=C.UTF-8
ENTRYPOINT ["/runner"]
CMD ["60"]

# Runs compiled C++, Go and Rust programs.
FROM base AS judge-native
COPY --from=runner /runner /runner

FROM gcc:13-bookworm AS cpp-toolchain
RUN cd /usr/local \
 && rm -rf share go lib64/go bin/*go* bin/*fortran* bin/lto-dump bin/gcov* bin/cpp bin/c++ \
      lib64/libgo* lib64/libgfortran* lib64/libasan* lib64/libtsan* lib64/liblsan* lib64/libubsan* \
      lib64/libhwasan* lib64/libobjc* lib64/libitm* lib64/libvtv* lib64/libcaf* \
 && cd libexec/gcc/*/* && rm -rf cc1 f951 go1 lto1 cgo vet buildid test2json install-tools plugin

FROM base AS judge-cpp
USER root
RUN apt-get update && apt-get install -y --no-install-recommends binutils libc6-dev \
 && rm -rf /var/lib/apt/lists/* /usr/share/doc /usr/share/locale /usr/share/man
COPY --from=cpp-toolchain /usr/local /usr/local
COPY cpp/flags /opt/judge/cpp.flags
# The precompiled header is only used when the flags match exactly, hence the shared flags file.
RUN header=$(find /usr/local/include/c++ -path '*/bits/stdc++.h') \
 && g++ @/opt/judge/cpp.flags -x c++-header "$header" -o "$header.gch"
USER 10001:10001
COPY --from=runner /runner /runner

FROM python:3.11-slim-bookworm AS judge-python
# The official image ships without .pyc files and ours is read-only, so without this every single
# run would recompile the standard library modules it imports.
RUN python -m compileall -q --invalidation-mode unchecked-hash /usr/local/lib/python3.11 \
 && mkdir /box && chown 10001:10001 /box
USER 10001:10001
WORKDIR /box
ENV HOME=/box TMPDIR=/box LANG=C.UTF-8
COPY --from=runner /runner /runner
ENTRYPOINT ["/runner"]
CMD ["60"]

FROM eclipse-temurin:24-jdk-noble AS java-toolchain
RUN jlink --add-modules java.base,java.logging,java.compiler,jdk.compiler,jdk.unsupported,jdk.jartool \
      --strip-debug --no-header-files --no-man-pages --compress zip-0 --generate-cds-archive --output /opt/jre
COPY java/CompileToJar.java /src/
RUN cd /src && javac -d classes CompileToJar.java && jar cf /opt/jre/judge-compiler.jar -C classes .

FROM base AS judge-java
USER root
COPY --from=java-toolchain /opt/jre /opt/java
# javac is not part of the JDK's default class data archive. Archiving the classes that a typical
# compile touches cuts its start-up time roughly in half.
COPY java/Warmup.java /tmp/warmup/Main.java
RUN cd /tmp/warmup \
 && /opt/java/bin/java -XX:+UseSerialGC -XX:TieredStopAtLevel=1 \
      -XX:ArchiveClassesAtExit=/opt/java/judge-compiler.jsa \
      -cp /opt/java/judge-compiler.jar CompileToJar Main.java main.jar \
 && rm -rf /tmp/warmup
USER 10001:10001
COPY --from=runner /runner /runner

FROM base AS judge-node
USER root
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 \
 && rm -rf /var/lib/apt/lists/* /usr/share/doc
COPY --from=node:24-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY node/strip-types.mjs /opt/judge/strip-types.mjs
USER 10001:10001
COPY --from=runner /runner /runner

FROM golang:1.25-bookworm AS go-toolchain
ENV CGO_ENABLED=0 GOCACHE=/opt/go-cache GOTOOLCHAIN=local GOFLAGS=-trimpath
RUN go build std && rm -rf /usr/local/go/test /usr/local/go/api /usr/local/go/doc /usr/local/go/misc \
      /usr/local/go/src/cmd /usr/local/go/bin/gofmt /usr/local/go/pkg/tool/*/cover \
 && find /usr/local/go/src -name testdata -prune -exec rm -rf {} + \
 && find /usr/local/go/src -name '*_test.go' -delete

FROM base AS judge-go
COPY --from=go-toolchain /usr/local/go /usr/local/go
# Read-only at run time: go falls back to rebuilding what is missing and ignores failed writes.
COPY --from=go-toolchain /opt/go-cache /opt/go-cache
ENV CGO_ENABLED=0 GOCACHE=/opt/go-cache GOTOOLCHAIN=local GOFLAGS=-trimpath GO111MODULE=off
COPY --from=runner /runner /runner

FROM rust:1-slim-bookworm AS rust-toolchain
RUN mv "$(rustc --print sysroot)" /opt/rust && cd /opt/rust \
 && rm -rf share etc libexec bin/cargo* bin/rustdoc bin/rust-gdb* bin/rust-lldb lib/rustlib/*/bin/wasm*

FROM base AS judge-rust
USER root
# gcc only drives the linker; its compiler proper is dead weight.
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev \
 && rm -rf /var/lib/apt/lists/* /usr/share/doc /usr/share/locale /usr/share/man /usr/lib/gcc/*/12/cc1 /usr/lib/gcc/*/12/lto1
COPY --from=rust-toolchain /opt/rust /opt/rust
USER 10001:10001
COPY --from=runner /runner /runner
