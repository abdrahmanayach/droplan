import { createRoot } from "react-dom/client";
import { App } from "./features/transfers/App";

import "./style.css";
createRoot(document.getElementById("root")!).render(<App />);
