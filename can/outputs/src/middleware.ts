
import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: [
    "/",
    "/login",
    "/register",
    "/privacy",
    "/student",
    "/admin",
    "/api/login",
    "/api/register",
    "/api/submissions",
    "/api/cron/sheets",
  ],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
