import { createRoot } from "react-dom/client";
import App from "./App";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("App root was not found.");

document.documentElement.classList.add("js");
createRoot(rootElement).render(<App />);


