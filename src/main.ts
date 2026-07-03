import { App } from "./components/App";
import "./styles/global.css";

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("App root element was not found.");
}

root.appendChild(App());
