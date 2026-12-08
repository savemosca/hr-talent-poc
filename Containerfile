# TalentFlow with sign-in. Works with Podman and Docker; see docs/LOGIN.md.
# Rebuild regularly with --pull to receive Node.js and Alpine security updates.
FROM docker.io/library/node:26-alpine

WORKDIR /app
# Only what the server needs. Files belong to root, so the running process cannot change them.
COPY package.json index.html style.css ./
COPY js ./js
COPY assets/portraits ./assets/portraits
COPY outputs/sample-data ./outputs/sample-data
COPY server ./server

# Local users are the only data kept by the server.
RUN mkdir /data && chown node:node /data && chmod 700 /data
VOLUME /data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    USERS_FILE=/data/users.json
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/login').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

CMD ["node", "server/server.cjs"]
