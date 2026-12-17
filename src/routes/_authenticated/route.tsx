import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Everything under this folder needs a signed-in user. The session lives in the browser, so
// the check runs there (ssr: false) and hands the user to every child route.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    let user = data.user;
    // Offline the server can't confirm the account; trust the session saved on this device so
    // the saved timetable still opens. Nothing can be read from the server until back online.
    if (!user && !navigator.onLine) {
      user = (await supabase.auth.getSession()).data.session?.user ?? null;
    }
    if (!user) throw redirect({ to: "/auth" });
    return { user };
  },
  component: () => <Outlet />,
});
