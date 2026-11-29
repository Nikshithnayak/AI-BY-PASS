import { prisma } from "@/lib/db";

const DEFAULT_USER_ID = "studio-default-user";
const DEFAULT_WORKSPACE_ID = "studio-default-workspace";

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    emailVerifiedAt: Date | null;
    googleId: string | null;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    storageQuotaBytes: number;
    role: string;
  };
}

let cachedContextPromise: Promise<AuthContext> | null = null;

async function ensureDefaultStudioContext(): Promise<AuthContext> {
  const user = await prisma.user.upsert({
    where: { id: DEFAULT_USER_ID },
    update: {},
    create: {
      id: DEFAULT_USER_ID,
      email: "studio@aimediabypass.local",
      name: "Studio Owner",
      role: "OWNER",
      settings: {
        create: {
          defaultStripMetadata: true,
          preserveColorProfile: true,
          retentionDays: 90,
          theme: "light",
        },
      },
    },
  });

  const workspace = await prisma.workspace.upsert({
    where: { id: DEFAULT_WORKSPACE_ID },
    update: {},
    create: {
      id: DEFAULT_WORKSPACE_ID,
      name: "Studio Workspace",
      slug: "studio-workspace",
      ownerId: user.id,
      members: {
        create: {
          userId: user.id,
          role: "OWNER",
        },
      },
    },
  });

  return {
    sessionId: "open-studio-session",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      emailVerifiedAt: user.emailVerifiedAt,
      googleId: user.googleId,
    },
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      storageQuotaBytes: workspace.storageQuotaBytes,
      role: "OWNER",
    },
  };
}

export async function getAuthContext(): Promise<AuthContext> {
  if (!cachedContextPromise) {
    cachedContextPromise = ensureDefaultStudioContext().catch((err) => {
      cachedContextPromise = null;
      throw err;
    });
  }
  return cachedContextPromise;
}

export function clearCachedStudioContext() {
  cachedContextPromise = null;
}
