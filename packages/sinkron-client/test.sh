set -e # exit on error
if [[ -z "$SKIP_RECREATE" ]]; then
    docker compose -f ../../crates/sinkron-tests/test.docker-compose.yml up \
        --build --detach --force-recreate --renew-anon-volumes
fi
./node_modules/.bin/rspack --config rspack.config.test.ts
./node_modules/.bin/mocha ./build/test.mjs
