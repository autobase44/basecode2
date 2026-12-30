C="docker compose -f docker-compose.base44.yml"
SUDO=$(command -v sudo)
$C up seed
ID=$(docker inspect --format '{{.Id}}' $($C ps -aq seed))
DIR=$(docker info --format '{{.DockerRootDir}}')/containers/$ID
$SUDO touch $DIR/keep && $SUDO chattr +i $DIR/keep
docker rm $ID
docker inspect --format 'JOB state={{.State.Status}} exit={{.State.ExitCode}}' $ID
$C ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'
