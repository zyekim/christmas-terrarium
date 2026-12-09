import {flushSync} from "react-dom";
import {createRoot} from "react-dom/client";
import {App} from "./App";
import "./style.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
flushSync(() => createRoot(root).render(<App />));
void import("./engine/scene.js");
void import("./postcard");
