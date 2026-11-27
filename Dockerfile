FROM eclipse-temurin:21-jdk-noble AS build

RUN apt-get update \
    && apt-get install --yes --no-install-recommends ca-certificates curl unzip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
COPY . .

# Build the browser client and standalone Jetty distribution. The complete test
# suite runs in CI and does not need to run again for every deployment image.
RUN --mount=type=cache,target=/root/.gradle \
    --mount=type=cache,target=/root/.m2 \
    --mount=type=cache,target=/root/.lein \
    --mount=type=cache,target=/root/.npm \
    ./gradlew --no-daemon :server:installDist \
    || { find /root/.npm/_logs -maxdepth 1 -type f -print -exec cat {} \; 2>/dev/null; exit 1; }

FROM eclipse-temurin:21-jre-noble

RUN groupadd --system varied \
    && useradd --system --gid varied --home-dir /opt/varied varied

COPY --from=build --chown=varied:varied \
    /workspace/server/build/install/server /opt/varied

USER varied
WORKDIR /opt/varied

ENV PORT=10000
ENV VARIED_KERNEL=collaborative
ENV JAVA_OPTS="-Xms32m -Xmx320m -XX:+UseSerialGC"

EXPOSE 10000

CMD ["/opt/varied/bin/server", "--no-browse"]
