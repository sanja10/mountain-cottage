// import { createServer } from "http";
// import app from "./app.js";
import { createServer } from 'http';
import app from './app.js';

const port = Number(process.env.PORT) || 4000;
createServer(app).listen(port, () => console.log(`[API] listening on ${port}`));
