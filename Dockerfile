# Temporary SkyFire Education acceptance image, independent of GitHub Pages.
FROM node:24-bookworm-slim
WORKDIR /app
COPY foundation/*.mjs ./foundation/
COPY foundation/public ./foundation/public/
COPY learning-lab/course.js learning-lab/expanded.js learning-lab/deep.js learning-lab/v07.js ./learning-lab/
COPY learning-lab/assets ./learning-lab/assets/
RUN mkdir -p /data && chown node:node /data && chmod 0700 /data
ENV NODE_ENV=production PORT=8080 SKYFIRE_TEST_DB=/data/education-acceptance.sqlite
EXPOSE 8080
# The entrypoint only takes ownership of the dedicated test mount; it drops privileges before opening the DB.
CMD ["node","foundation/staging-entrypoint.mjs"]
