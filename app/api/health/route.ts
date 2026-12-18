export async function GET(request: Request) {
  // ?fail=1 throws on purpose so that monitoring can be tried on the logs (spec 023).
  if (new URL(request.url).searchParams.get("fail") === "1") {
    throw new Error("PetHelp health: forced failure");
  }
  return Response.json({
    ok: true,
    layer: "server",
    message: "Запрос прошёл от браузера до серверного маршрута",
  });
}
