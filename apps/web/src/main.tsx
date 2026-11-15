import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import "./index.css";
import Landing from "./interfaces/Landing";
import EmergencyApp from "./interfaces/emergency/EmergencyApp";
import DriverApp from "./interfaces/driver/DriverApp";
import Dashboard from "./interfaces/dashboard/Dashboard";

const router = createBrowserRouter([
  { path: "/", element: <Landing /> },
  { path: "/emergency", element: <EmergencyApp /> },
  { path: "/driver", element: <DriverApp /> },
  { path: "/dashboard", element: <Dashboard /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
