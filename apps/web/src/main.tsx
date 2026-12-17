import "@fontsource/heebo/hebrew-400.css";
import "@fontsource/heebo/hebrew-700.css";
import "@fontsource/heebo/latin-400.css";
import "@fontsource/heebo/latin-700.css";
import "@mantine/core/styles.css";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

// Until sign-in exists (F-04) nobody is signed in: the login screen is the only page.
const root = document.getElementById("root");
if (root !== null) createRoot(root).render(<App />);
