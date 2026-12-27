import { handle } from "../../src/door.js";
export const onRequest = c => handle(c.request, c.env);
