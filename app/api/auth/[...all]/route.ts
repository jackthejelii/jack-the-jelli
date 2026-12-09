import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

// Better Auth reads the current request's database connection synchronously
// (see lib/auth.ts), so open it before handing the request over.
export async function GET(request: Request) {
  await connectDB();
  return handler.GET(request);
}

export async function POST(request: Request) {
  await connectDB();
  return handler.POST(request);
}
