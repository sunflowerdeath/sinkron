set -e # exit on error
if [[ -z "$SKIP_RECREATE" ]]; then
    docker compose -f ./local.docker-compose.yml up \
        --build --detach --force-recreate --renew-anon-volumes
fi
cargo test
