// Menjalankan backend di komputer sendiri: bun run start
import app from './index';

console.log(
  app.routes.map((route) => `${route.method} ${route.path}`),
);

app.listen(3000);

console.log(
  `Backend running at ${app.server?.hostname}:${app.server?.port}`,
);