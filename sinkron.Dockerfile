FROM rust:1.100-alpine3.24 AS build
ARG ENV=prod
COPY . /app
WORKDIR /app
RUN apk add --no-cache musl-dev
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    if [ "$ENV" = "dev" ]; then \
        cargo build --locked -p sinkron && \
        cp /app/target/debug/sinkron /app/sinkron; \
    else \
        cargo build --locked --release -p sinkron && \
        cp /app/target/release/sinkron /app/sinkron; \
    fi

FROM alpine:3.21
COPY --from=build /app/sinkron /app/sinkron
WORKDIR /app
EXPOSE 80
CMD ./sinkron
