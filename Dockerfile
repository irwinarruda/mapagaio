FROM oven/bun:1.4.4 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1.4.4-distroless
WORKDIR /app
COPY --from=build /app/.output .output
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
USER nonroot
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --start-interval=1s \
  CMD ["bun", "-e", "const { ok } = await fetch('http://127.0.0.1:3000/api/v1/catalogue'); process.exit(ok ? 0 : 1)"]
ENTRYPOINT ["bun", ".output/server/index.mjs"]
