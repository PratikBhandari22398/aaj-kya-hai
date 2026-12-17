// The class data layer: classes, membership and profiles in the Supabase database.
// Creating, joining and role changes go through checked database functions; everything else
// is filtered by row-level security.
import { supabase } from "@/integrations/supabase/client";

export type ClassRole = "owner" | "admin" | "member";

export interface ClassMembership {
  id: string;
  name: string;
  joinCode: string;
  role: ClassRole;
  adminRequested: boolean;
}

export interface ClassMember {
  userId: string;
  name: string;
  role: ClassRole;
  adminRequested: boolean;
}

/** The creator and the admins they approve can edit; everyone else reads. */
export function canEdit(role: ClassRole | undefined): boolean {
  return role === "owner" || role === "admin";
}

export function normalizeJoinCode(code: string): string {
  return code.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

export function joinLink(origin: string, joinCode: string): string {
  return `${origin}/join/${joinCode}`;
}

const ACTIVE_CLASS_KEY = "aaj-kya-hai.active-class";

/** Which class this device last showed; a display preference, never a permission. */
export function readActiveClassId(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(ACTIVE_CLASS_KEY);
}
export function writeActiveClassId(id: string): void {
  window.localStorage.setItem(ACTIVE_CLASS_KEY, id);
}
export function pickActiveClass(
  classes: ClassMembership[],
  preferredId: string | null,
): ClassMembership | undefined {
  return classes.find((item) => item.id === preferredId) ?? classes[0];
}

export const classStore = {
  async listMine(userId: string): Promise<ClassMembership[]> {
    const { data, error } = await supabase
      .from("class_members")
      .select("role, admin_requested, joined_at, classes(id, name, join_code)")
      .eq("user_id", userId)
      .order("joined_at")
      .order("class_id");
    if (error) throw error;
    return data.flatMap((row) =>
      row.classes
        ? [
            {
              id: row.classes.id,
              name: row.classes.name,
              joinCode: row.classes.join_code,
              role: row.role,
              adminRequested: row.admin_requested,
            },
          ]
        : [],
    );
  },
  async create(name: string): Promise<string> {
    const { data, error } = await supabase.rpc("create_class", { _name: name });
    if (error) throw error;
    return data.id;
  },
  async join(code: string): Promise<{ id: string; name: string }> {
    const { data, error } = await supabase.rpc("join_class", { _code: normalizeJoinCode(code) });
    if (error) throw error;
    return { id: data.id, name: data.name };
  },
  async rename(classId: string, name: string): Promise<void> {
    const { error } = await supabase.from("classes").update({ name: name.trim() }).eq("id", classId);
    if (error) throw error;
  },
  async remove(classId: string): Promise<void> {
    const { error } = await supabase.from("classes").delete().eq("id", classId);
    if (error) throw error;
  },
  async members(classId: string): Promise<ClassMember[]> {
    const { data, error } = await supabase
      .from("class_members")
      .select("user_id, role, admin_requested, joined_at, profiles(display_name)")
      .eq("class_id", classId)
      .order("joined_at")
      .order("user_id");
    if (error) throw error;
    return data.map((row) => ({
      userId: row.user_id,
      name: row.profiles?.display_name.trim() || "Unnamed student",
      role: row.role,
      adminRequested: row.admin_requested,
    }));
  },
  async removeMember(classId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from("class_members")
      .delete()
      .eq("class_id", classId)
      .eq("user_id", userId);
    if (error) throw error;
  },
  async requestAdmin(classId: string): Promise<void> {
    const { error } = await supabase.rpc("request_admin", { _class_id: classId });
    if (error) throw error;
  },
  async setRole(classId: string, userId: string, role: "admin" | "member"): Promise<void> {
    const { error } = await supabase.rpc("set_member_role", {
      _class_id: classId,
      _user_id: userId,
      _role: role,
    });
    if (error) throw error;
  },
  async displayName(userId: string): Promise<string> {
    const { data, error } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data?.display_name ?? "";
  },
  async setDisplayName(userId: string, name: string): Promise<void> {
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userId, display_name: name.trim().slice(0, 60) });
    if (error) throw error;
  },
};
