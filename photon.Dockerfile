FROM rust:1.100-alpine3.24 AS build
ARG ENV=prod
COPY . /app
WORKDIR /app
RUN echo "Building photon, env=${ENV}"
RUN apk add --no-cache musl-dev
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    if [ "$ENV" = "dev" ]; then \
        cargo build --locked -p photon --features testing && \
        cp /app/target/debug/photon /app/photon; \
    else \
        cargo build --locked --release -p photon && \
        cp /app/target/release/photon /app/photon; \
    fi

FROM alpine:3.21
COPY --from=build /app/photon /app/photon
WORKDIR /app
EXPOSE 80
CMD ./photon
