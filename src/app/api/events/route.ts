import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { swmsEventBus, SwmsRealtimeEvent } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json(
      { error: "يرجى تسجيل الدخول للمتابعة.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      // Initial connection handshake
      send({ type: "CONNECTED", role: user.role, timestamp: new Date().toISOString() });

      const onEvent = (event: SwmsRealtimeEvent) => {
        if (user.role === "ADMIN") {
          if (event.targetRole === "ADMIN" || event.targetRole === "ALL") {
            send(event);
          }
          return;
        }

        // CUSTOMER receives events targeted to ALL or specifically to their customerId
        if (
          event.targetCustomerId === user.userId ||
          (event.targetRole === "ALL" && !event.targetCustomerId)
        ) {
          send(event);
        }
      };

      swmsEventBus.on("swms-event", onEvent);

      // Keepalive heartbeat every 25s
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 25000);

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        swmsEventBus.off("swms-event", onEvent);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
