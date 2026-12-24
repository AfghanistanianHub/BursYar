# Image for the hourly backup job. Build from this folder.
# pg_dump must be the server's major version or newer; the hosted server runs 17.
FROM node:24-alpine
RUN apk add --no-cache postgresql17-client age
WORKDIR /job
COPY lib.mjs backup.mjs ./
USER node
CMD ["node","backup.mjs"]
