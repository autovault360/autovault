"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";

export type AuthUser = {
  userId: string;
  dealershipId: string;
  role: "super_admin" | "owner" | "manager" | "sales_rep" | "cpa" | "wholesale_dealer";
};

export type ActionResult =
  | { success: true; vehicleId?: string }
  | { success: false; error: string };

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; error: string };

type UserProfile = {
  id: string;
  dealership_id: string | null;
  role: AuthUser["role"];
};

async function resolveDealershipId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profile: UserProfile,
): Promise<string | null> {
  if (profile.dealership_id) {
    return profile.dealership_id;
  }

  if (profile.role !== "super_admin") {
    return null;
  }

  const { data: dealership } = await supabase
    .from("dealerships")
    .select("id")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  return dealership?.id ?? null;
}

export async function authenticateUser(): Promise<AuthResult> {
  const supabase = await createClient();

  let authUserId: string;

  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    authUserId = user.id;
  } else {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      return { ok: false, error: "Authentication required" };
    }
    authUserId = session.user.id;
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("id, dealership_id, role")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (profileError) {
    return { ok: false, error: `Database error: ${profileError.message}` };
  }

  if (!profile) {
    return {
      ok: false,
      error: `User profile not found for auth ID ${authUserId}. Ensure a row exists in the users table with this auth_user_id.`,
    };
  }

  const dealershipId = await resolveDealershipId(supabase, profile);

  if (!dealershipId) {
    if (profile.role === "super_admin") {
      return {
        ok: false,
        error:
          "No dealership exists yet. Create a dealership before managing vehicles.",
      };
    }

    return {
      ok: false,
      error: "Your account is not linked to a dealership.",
    };
  }

  return {
    ok: true,
    user: {
      userId: profile.id,
      dealershipId,
      role: profile.role,
    },
  };
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const result = await authenticateUser();
  return result.ok ? result.user : null;
}

export async function assertVehicleActive(
  supabase: Awaited<ReturnType<typeof createClient>>,
  vehicleId: string,
  dealershipId: string,
): Promise<string | null> {
  const { data: vehicle, error } = await supabase
    .from("vehicles")
    .select("status")
    .eq("id", vehicleId)
    .eq("dealership_id", dealershipId)
    .single();

  if (error || !vehicle) return "Vehicle not found";
  if (vehicle.status === "sold" || vehicle.status === "loss") {
    return "Vehicle is already marked as sold/loss and cannot be modified";
  }
  if (vehicle.status === "pending_deal") {
    return "Vehicle has a deal jacket in progress and cannot be modified";
  }
  return null;
}

export type StorageBucket =
  | "vehicle-images"
  | "vehicle-documents"
  | "customer-images"
  | "user-images"
  | "expense-receipts"
  | "deal-jacket-documents";

export async function uploadFile(
  bucket: StorageBucket,
  storagePath: string,
  file: File,
): Promise<string> {
  const supabase = await createClient();

  let body: Blob | ArrayBuffer = file;
  let contentType = file.type;

  if (bucket === "vehicle-images") {
    try {
      const sharp = (await import("sharp")).default;
      const buffer = Buffer.from(await file.arrayBuffer());
      const optimized = await sharp(buffer)
        .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer();
      body = new Blob([new Uint8Array(optimized)], { type: "image/jpeg" });
      contentType = "image/jpeg";
    } catch {
      console.warn("Image optimization failed, uploading original");
    }
  }

  const storageClient = createServiceClient();
  const { error } = await storageClient.storage
    .from(bucket)
    .upload(storagePath, body, {
      upsert: true,
      contentType,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  return storagePath;
}

export async function getSignedUrl(
  bucket: StorageBucket,
  storagePath: string,
  expiresInSeconds: number = 3600,
): Promise<string> {
  const supabase = createServiceClient();

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data) {
    throw new Error(`Signed URL failed: ${error.message}`);
  }

  return data.signedUrl;
}

export async function checkVinUniqueness(
  vin: string,
  excludeVehicleId?: string,
): Promise<{ isDuplicate: boolean }> {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { isDuplicate: false };

  const { data: profile } = await supabase
    .from("users")
    .select("dealership_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!profile?.dealership_id) return { isDuplicate: false };

  let query = supabase
    .from("vehicles")
    .select("id")
    .eq("dealership_id", profile.dealership_id)
    .eq("vin", vin)
    .is("deleted_at", null);

  if (excludeVehicleId) {
    query = query.neq("id", excludeVehicleId);
  }

  const { data } = await query.maybeSingle();
  return { isDuplicate: !!data };
}

export type SourceEntity =
  | "vehicle"
  | "customer"
  | "deal"
  | "expense"
  | "deal_jacket"
  | "dealership_expense"
  | "user"
  | "wholesale_document";

export type TrackFileOptions = {
  sourceEntity?: SourceEntity;
  sourceEntityId?: string;
};

export async function getNormalizedFileType(mimeType: string, fileName?: string): Promise<string> {
  const ext = fileName?.split(".").pop()?.toLowerCase();
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  if (mimeType === "image/gif") return "other";
  if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") return "xlsx";
  if (mimeType === "application/vnd.ms-excel") return "xlsx";
  if (mimeType.startsWith("video/")) return "mp4";
  if (ext === "pdf") return "pdf";
  if (ext === "jpg" || ext === "jpeg") return "jpg";
  if (ext === "png") return "png";
  if (ext === "webp") return "webp";
  if (ext === "xlsx" || ext === "xls") return "xlsx";
  if (ext === "mp4" || ext === "mov") return "mp4";
  return "other";
}

/**
 * Register a file in the unified files table after upload.
 * Call this after uploadFile() to track the file.
 */
export async function trackFile(
  file: File,
  bucket: StorageBucket,
  storagePath: string,
  dealershipId: string,
  userId: string,
  options?: TrackFileOptions,
): Promise<string | null> {
  const supabase = await createClient();
  const fileType = await getNormalizedFileType(file.type, file.name);

  const { data, error } = await supabase
    .from("files")
    .insert({
      dealership_id: dealershipId,
      bucket,
      storage_path: storagePath,
      original_name: file.name,
      file_size: file.size,
      mime_type: file.type || "application/octet-stream",
      file_type: fileType,
      source_entity: options?.sourceEntity ?? null,
      source_entity_id: options?.sourceEntityId ?? null,
      uploaded_by: userId,
    })
    .select("id")
    .single();

  if (error) {
    console.error("trackFile failed:", error.message);
    return null;
  }
  return data.id;
}

export async function rollbackVehicle(
  vehicleId: string,
  storagePaths: string[],
  bucket: "vehicle-images" | "vehicle-documents",
): Promise<void> {
  const supabase = await createClient();

  if (storagePaths.length > 0) {
    const { error: removeError } = await supabase.storage
      .from(bucket)
      .remove(storagePaths);

    if (removeError) {
      console.error("Rollback: failed to remove files", removeError.message);
    }
  }

  if (bucket === "vehicle-images" && storagePaths.length > 0) {
    const { error: imageDeleteError } = await supabase
      .from("vehicle_images")
      .update({ deleted_at: new Date().toISOString() })
      .eq("vehicle_id", vehicleId)
      .in("storage_path", storagePaths)
      .is("deleted_at", null);

    if (imageDeleteError) {
      console.error(
        "Rollback: failed to soft-delete vehicle image records",
        imageDeleteError.message,
      );
    }
  }

  const { error: deleteError } = await supabase
    .from("vehicles")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", vehicleId);

  if (deleteError) {
    console.error("Rollback: failed to soft-delete vehicle", deleteError.message);
  }
}
