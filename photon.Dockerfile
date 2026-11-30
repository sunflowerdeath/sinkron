FROM rust:1.100-alpine3.24 AS build
COPY . /app
WORKDIR /app
RUN apk add --no-cache musl-dev
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    cargo build --locked -p photon && \
    cp /app/target/debug/photon /app/photon

FROM alpine:3.21
COPY --from=build /app/photon /app/photon
WORKDIR /app
EXPOSE 80
CMD ./photon
