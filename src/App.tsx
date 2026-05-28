import { useState, useEffect, useCallback } from "react";
import {
  Bell, DoorOpen, Accessibility, Phone, MapPin,
  Plus, CheckCircle, Clock, AlertTriangle, ChevronLeft,
  Home, Store, Settings, HelpCircle, Ruler,
  Lock, Mail, LogOut, Trash2,
  UserCheck, ShoppingBag, CreditCard, FileText,
  Volume2, Compass, ArrowLeftRight, Car,
  Key, Package, MessageSquare, PhoneCall,
  GraduationCap, Edit3, ThumbsUp, TrendingUp,
  Heart
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { supabase } from "./supabaseClient";

// ─── Types ─────────────────────────────────────────────────────────
type Page =
  | { kind: "home" }
  | { kind: "visitor"; businessId: string }
  | { kind: "dashboard"; businessId: string }
  | { kind: "admin" }
  | { kind: "login"; redirect?: Page };

interface Business {
  id: string;
  name: string;
  address: string;
  phone: string;
  accessibility_note: string;
  owner_id?: string;
  enabled_services?: string[]; // JSON array stored in DB
}

interface HelpRequest {
  id: string;
  business_id: string;
  request_type: string;
  status: string;
  created_at: string;
  seen_at?: string;
  completed_at?: string;
}

interface Service {
  id: string;
  category: "entry_exit" | "stay" | "parking" | "general";
  label: string;
  isMandatory: boolean;
  icon: any;
}

const CATEGORIES = [
  { key: "entry_exit", label: "כניסה ויציאה מהעסק" },
  { key: "stay", label: "שהייה בתוך העסק" },
  { key: "parking", label: "חניה והגעה" },
  { key: "general", label: "סיוע כללי" },
] as const;

const HELP_SERVICES: Service[] = [
  // כניסה ויציאה מהעסק
  { id: "door_open", category: "entry_exit", label: "פתיחת דלת", isMandatory: true, icon: DoorOpen },
  { id: "step_help", category: "entry_exit", label: "עזרה עם מדרגה", isMandatory: true, icon: Accessibility },
  { id: "ramp_bring", category: "entry_exit", label: "הבאת רמפה", isMandatory: true, icon: Ruler },
  { id: "escort_entry", category: "entry_exit", label: "ליווי בכניסה או ביציאה מהעסק", isMandatory: true, icon: UserCheck },
  { id: "heavy_door", category: "entry_exit", label: "עזרה במעבר בדלת כבדה", isMandatory: false, icon: DoorOpen },
  { id: "step_escort", category: "entry_exit", label: "סיוע בירידה/עלייה במדרגה", isMandatory: false, icon: Accessibility },
  { id: "bags_help", category: "entry_exit", label: "עזרה עם שקיות או ציוד עד היציאה", isMandatory: false, icon: ShoppingBag },
  { id: "call_staff_entry", category: "entry_exit", label: "קריאה לעובד שיגיע לכניסה", isMandatory: false, icon: Bell },

  // שהייה בתוך העסק
  { id: "escort_table", category: "stay", label: "ליווי לשולחן / לעמדת שירות", isMandatory: true, icon: MapPin },
  { id: "clear_path", category: "stay", label: "פינוי מעבר או הזזת כיסאות", isMandatory: true, icon: ArrowLeftRight },
  { id: "seating_adjust", category: "stay", label: "התאמת מקום ישיבה נגיש", isMandatory: true, icon: Accessibility },
  { id: "order_help", category: "stay", label: "סיוע בהזמנה מול קופה או עובד", isMandatory: true, icon: CreditCard },
  { id: "toilet_direct", category: "stay", label: "הכוונה לשירותים נגישים", isMandatory: true, icon: HelpCircle },
  { id: "accessible_menu", category: "stay", label: "הבאת תפריט נגיש", isMandatory: false, icon: FileText },
  { id: "read_menu", category: "stay", label: "הקראת תפריט / הסבר בעל פה", isMandatory: false, icon: Volume2 },
  { id: "orient_help", category: "stay", label: "עזרה בהתמצאות בתוך העסק", isMandatory: false, icon: Compass },
  { id: "move_zones", category: "stay", label: "סיוע במעבר בין אזורים בעסק", isMandatory: false, icon: ArrowLeftRight },
  { id: "call_staff_stay", category: "stay", label: "קריאה לעובד במהלך השהייה", isMandatory: false, icon: Bell },

  // חניה והגעה
  { id: "parking_direct", category: "parking", label: "הכוונה לחניית נכים קרובה", isMandatory: true, icon: Car },
  { id: "escort_parking", category: "parking", label: "ליווי מהחניה אל העסק / מהעסק אל החניה", isMandatory: true, icon: UserCheck },
  { id: "accessible_entrance", category: "parking", label: "הכוונה לכניסה הנגישה ביותר", isMandatory: true, icon: Accessibility },
  { id: "open_gate", category: "parking", label: "פתיחת שער / מחסום חניה", isMandatory: false, icon: Key },
  { id: "exit_car", category: "parking", label: "סיוע בירידה מהרכב", isMandatory: false, icon: Car },
  { id: "wheelchair_trunk", category: "parking", label: "סיוע בהוצאת כיסא גלגלים / הליכון מהרכב", isMandatory: false, icon: Accessibility },
  { id: "baggage_car", category: "parking", label: "עזרה עם ציוד מהרכב", isMandatory: false, icon: Package },
  { id: "load_car", category: "parking", label: "עזרה בהעמסת ציוד חזרה לרכב", isMandatory: false, icon: Package },
  { id: "notify_arrival", category: "parking", label: "דיווח לעסק שהלקוח ממתין בחניה", isMandatory: false, icon: MessageSquare },

  // סיוע כללי
  { id: "call_staff_general", category: "general", label: "קריאה לעובד לעזרה", isMandatory: true, icon: Bell },
  { id: "custom_request", category: "general", label: "בקשה אחרת / פירוט חופשי", isMandatory: true, icon: Edit3 },
  { id: "phone_explain", category: "general", label: "בקשת הסבר טלפוני / הודעה", isMandatory: false, icon: Phone },
  { id: "urgent_help", category: "general", label: "בקשה לעזרה דחופה", isMandatory: false, icon: AlertTriangle },
  { id: "custom_service", category: "general", label: "התאמת השירות לפי הצורך של הלקוח", isMandatory: false, icon: Settings },
  { id: "contact_escort", category: "general", label: "יצירת קשר עם מלווה / נהג", isMandatory: false, icon: PhoneCall },
  { id: "expert_staff", category: "general", label: "בקשת עובד שמכיר את נושא הנגישות", isMandatory: false, icon: GraduationCap }
];

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
}

function getBusinessRequestUrl(businessId: string) {
  return `${window.location.origin}/store/${businessId}`;
}

// ─── QR Code Generator ─────────────────────────────────────────────
function BusinessQRCode({ businessId, size = "lg" }: { businessId: string; size?: "sm" | "lg" }) {
  const isSm = size === "sm";
  const qrSize = isSm ? 150 : 200;
  const url = getBusinessRequestUrl(businessId);
  return (
    <div className="flex flex-col items-center">
      <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-center">
        <QRCodeCanvas value={url} size={qrSize} level="H" includeMargin={false} />
      </div>
      <p className={`font-mono text-teal-600 mt-3 font-medium ${isSm ? "text-sm" : "text-lg"}`} dir="ltr">
        {url}
      </p>
    </div>
  );
}

// ─── Navigation Bar ────────────────────────────────────────────────
function NavBar({ page, session, onNavigate }: { page: Page; session: any; onNavigate: (p: Page) => void }) {
  const currentKind = page.kind;
  const items: { kind: string; label: string; icon: typeof Home; nav: Page }[] = [
    { kind: "home", label: "ראשי", icon: Home, nav: { kind: "home" } },
  ];
  if (session) {
    items.push({ kind: "admin", label: "ניהול", icon: Settings, nav: { kind: "admin" } });
  }
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 bg-white border-t-2 border-teal-200 shadow-[0_-2px_12px_rgba(0,0,0,0.08)]">
      <div className="max-w-2xl mx-auto flex justify-around items-center py-2">
        {items.map(({ kind, label, icon: Icon, nav }) => (
          <button
            key={kind}
            onClick={() => onNavigate(nav)}
            aria-label={label}
            className={`flex flex-col items-center gap-0.5 px-6 py-1.5 rounded-xl text-sm font-bold transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-400 ${currentKind === kind
              ? "text-teal-700 bg-teal-50 scale-105"
              : "text-gray-400 hover:text-teal-600 hover:bg-gray-50"
              }`}
          >
            <Icon size={24} strokeWidth={currentKind === kind ? 2.5 : 2} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    "ממתין": "bg-amber-100 text-amber-800 border-amber-300",
    "בטיפול": "bg-blue-100 text-blue-800 border-blue-300",
    "טופל": "bg-emerald-100 text-emerald-800 border-emerald-300",
  };
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold border ${map[status] || "bg-gray-100 text-gray-700 border-gray-300"}`}>
      {status}
    </span>
  );
}

// ─── Owner Profile Creator for Super Admin ──────────────────────────
function OwnerProfileCreator({ ownerId, onProfileCreated }: { ownerId: string; onProfileCreated: () => void }) {
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      alert("נא למלא שם מלא");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("profiles").insert({
        id: ownerId,
        email: "",
        role: "store_admin",
        full_name: fullName.trim(),
        status: "active",
      });
      if (error) throw error;
      alert("הפרופיל נוצר בהצלחה!");
      onProfileCreated();
    } catch (err: any) {
      alert("שגיאה ביצירת הפרופיל: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!showForm) {
    return (
      <div className="flex justify-end mt-1">
        <button
          onClick={() => setShowForm(true)}
          className="text-[10px] bg-teal-600 hover:bg-teal-700 text-white px-2 py-0.5 rounded-lg font-bold transition-all shrink-0"
        >
          צור פרופיל לבעלים
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 mt-2 p-3 bg-white rounded-xl border border-teal-200 text-right w-full">
      <p className="text-[11px] font-bold text-gray-700">הזן שם הבעלים:</p>
      <input
        type="text"
        placeholder="שם מלא (פרטי ומשפחה)"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        required
        className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-gray-200 focus:outline-none focus:border-teal-500 text-right"
      />
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={() => setShowForm(false)}
          className="py-1 px-2.5 text-[10px] rounded bg-gray-100 text-gray-600 font-bold hover:bg-gray-200"
        >
          ביטול
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="py-1 px-3 text-[10px] rounded bg-teal-600 text-white font-bold hover:bg-teal-700 disabled:opacity-50"
        >
          {submitting ? "שומר..." : "שמור"}
        </button>
      </div>
    </form>
  );
}

// ─── Home Page ─────────────────────────────────────────────────────
// ─── Home Page ─────────────────────────────────────────────────────
function HomePage({
  session,
  profile,
  onNavigate,
  initialShowAdd = false,
}: {
  session: any;
  profile: any;
  onNavigate: (p: Page) => void;
  initialShowAdd?: boolean;
}) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Super Admin profiles state
  const [profiles, setProfiles] = useState<any[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"stores" | "users">("stores");
  const [searchTerm, setSearchTerm] = useState("");
  const [userSearchTerm, setUserSearchTerm] = useState("");

  // Form states for adding
  const [showAddForm, setShowAddForm] = useState(initialShowAdd);
  const [addName, setAddName] = useState("");
  const [addAddress, setAddAddress] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addNote, setAddNote] = useState("");
  const [addServices, setAddServices] = useState<string[]>([]);
  const [addSuccess, setAddSuccess] = useState(false);

  // Form states for editing
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editServices, setEditServices] = useState<string[]>([]);
  const [editSuccess, setEditSuccess] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const isSuperAdmin = profile?.role === "super_admin";

  const fetchBusinesses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase.from("stores").select("*");

      if (!isSuperAdmin) {
        // Business owner sees only their own businesses
        query = query.eq("owner_id", session?.user?.id);
      }

      const { data, error: fetchErr } = await query.order("created_at", { ascending: false });

      if (fetchErr) throw fetchErr;
      setBusinesses(data || []);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "שגיאה בטעינת העסקים");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, session?.user?.id]);

  const fetchAllProfiles = useCallback(async () => {
    if (!isSuperAdmin) return;
    setProfilesLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setProfiles(data || []);
    } catch (err: any) {
      console.error("Error fetching all profiles:", err);
    } finally {
      setProfilesLoading(false);
    }
  }, [isSuperAdmin]);

  const handleUpdateUserRole = async (userId: string, newRole: "super_admin" | "store_admin") => {
    if (userId === session?.user?.id) {
      alert("אינך יכול לשנות את התפקיד של עצמך!");
      return;
    }

    if (!window.confirm(`האם אתה בטוח שברצונך לשנות את התפקיד של משתמש זה ל-${newRole === "super_admin" ? "מנהל על" : "מנהל עסק"}?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: newRole })
        .eq("id", userId);

      if (error) throw error;
      alert("תפקיד המשתמש עודכן בהצלחה!");
      await fetchAllProfiles();
    } catch (err: any) {
      alert("שגיאה בעדכון תפקיד המשתמש: " + err.message);
    }
  };

  const handleUpdateUserStatus = async (userId: string, newStatus: "active" | "banned") => {
    if (userId === session?.user?.id) {
      alert("אינך יכול לשנות את הסטטוס של עצמך!");
      return;
    }

    const actionText = newStatus === "banned" ? "לחסום (באן)" : "לבטל חסימה";
    if (!window.confirm(`האם אתה בטוח שברצונך ${actionText} משתמש זה?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ status: newStatus })
        .eq("id", userId);

      if (error) throw error;
      alert("סטטוס המשתמש עודכן בהצלחה!");
      await fetchAllProfiles();
    } catch (err: any) {
      alert("שגיאה בעדכון סטטוס המשתמש: " + err.message);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (userId === session?.user?.id) {
      alert("אינך יכול למחוק את עצמך!");
      return;
    }

    if (!window.confirm("האם אתה בטוח שברצונך למחוק לצמיתות משתמש זה מהמערכת?")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .delete()
        .eq("id", userId);

      if (error) throw error;
      alert("המשתמש הוסר בהצלחה מהמערכת!");
      await fetchAllProfiles();
    } catch (err: any) {
      alert("שגיאה בהסרת המשתמש: " + err.message);
    }
  };

  useEffect(() => {
    fetchBusinesses();
    if (isSuperAdmin) {
      fetchAllProfiles();
    }
  }, [fetchBusinesses, fetchAllProfiles, isSuperAdmin]);

  // Sync initialShowAdd state when prop changes
  useEffect(() => {
    setShowAddForm(initialShowAdd);
  }, [initialShowAdd]);

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addName.trim() || !addAddress.trim()) {
      alert("שם העסק והכתובת הם שדות חובה");
      return;
    }

    setSubmitting(true);
    try {
      const newId = String(Date.now()).slice(-6);
      const storeData: any = {
        id: newId,
        name: addName.trim(),
        address: addAddress.trim(),
        phone: addPhone.trim(),
        accessibility_note: addNote.trim(),
        enabled_services: addServices,
      };

      if (!isSuperAdmin) {
        storeData.owner_id = session.user.id;
      }

      let { error: insertErr } = await supabase.from("stores").insert(storeData);

      // Defensive fallback if enabled_services column doesn't exist yet
      if (insertErr && (insertErr.message?.includes("enabled_services") || insertErr.message?.includes("schema cache"))) {
        console.warn("Column 'enabled_services' does not exist in Supabase yet. Retrying without it.");
        delete storeData.enabled_services;
        const { error: retryErr } = await supabase.from("stores").insert(storeData);
        insertErr = retryErr;
      }

      if (insertErr) throw insertErr;

      setAddSuccess(true);
      setAddName("");
      setAddAddress("");
      setAddPhone("");
      setAddNote("");
      setAddServices([]);

      // Refresh list
      await fetchBusinesses();

      setTimeout(() => {
        setAddSuccess(false);
        setShowAddForm(false);
      }, 2000);
    } catch (err: any) {
      alert("שגיאה בשמירת הנתונים: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (biz: Business) => {
    setEditingStoreId(biz.id);
    setEditName(biz.name);
    setEditAddress(biz.address);
    setEditPhone(biz.phone || "");
    setEditNote(biz.accessibility_note || "");
    setEditServices(biz.enabled_services || []);
  };

  const handleCancelEdit = () => {
    setEditingStoreId(null);
  };

  const handleUpdateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStoreId) return;
    if (!editName.trim() || !editAddress.trim()) {
      alert("שם העסק והכתובת הם שדות חובה");
      return;
    }

    setSubmitting(true);
    try {
      const updateData: any = {
        name: editName.trim(),
        address: editAddress.trim(),
        phone: editPhone.trim(),
        accessibility_note: editNote.trim(),
        enabled_services: editServices,
      };

      let { error: updateErr } = await supabase
        .from("stores")
        .update(updateData)
        .eq("id", editingStoreId);

      // Defensive fallback if enabled_services column doesn't exist yet
      if (updateErr && (updateErr.message?.includes("enabled_services") || updateErr.message?.includes("schema cache"))) {
        console.warn("Column 'enabled_services' does not exist in Supabase yet. Retrying without it.");
        delete updateData.enabled_services;
        const { error: retryErr } = await supabase
          .from("stores")
          .update(updateData)
          .eq("id", editingStoreId);
        updateErr = retryErr;
      }

      if (updateErr) throw updateErr;

      setEditSuccess(true);
      await fetchBusinesses();

      setTimeout(() => {
        setEditSuccess(false);
        setEditingStoreId(null);
      }, 2000);
    } catch (err: any) {
      alert("שגיאה בשמירת השינויים: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStore = async (id: string) => {
    if (!window.confirm("האם אתה בטוח שברצונך למחוק עסק זה? פעולה זו תמחק גם את כל הבקשות המשויכות אליו.")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("stores")
        .delete()
        .eq("id", id);

      if (error) throw error;

      await fetchBusinesses();
    } catch (err: any) {
      alert("שגיאה במחיקת העסק: " + err.message);
    }
  };

  const filteredBusinesses = businesses.filter(biz =>
    biz.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    biz.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredProfiles = profiles.filter(p =>
    p.status !== "deleted" &&
    (
      (p.email || "").toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      (p.full_name || "").toLowerCase().includes(userSearchTerm.toLowerCase())
    )
  );

  return (
    <div className="w-full px-4 sm:px-6 pt-6 pb-12 text-right">
      {/* Premium Hero Panel */}
      <div className="relative overflow-hidden bg-gradient-to-br from-teal-850 via-teal-700 to-cyan-850 text-white rounded-3xl p-6 sm:p-8 shadow-xl mb-8 border border-teal-600/30">
        {/* Decorative blur elements */}
        <div className="absolute -left-10 -top-10 w-48 h-48 rounded-full bg-teal-500/20 blur-2xl pointer-events-none"></div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 rounded-full bg-cyan-500/20 blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex-1">
            <h1 className="text-3xl sm:text-4xl font-extrabold mb-2 bg-clip-text bg-gradient-to-r from-white to-teal-100">
              {isSuperAdmin ? "לוח בקרה - מנהל על" : "מרכז השליטה שלך"}
            </h1>
            <p className="text-teal-100/90 text-base sm:text-lg max-w-xl font-medium leading-relaxed mb-4">
              שלום, <span className="font-bold text-white">{session?.user?.email?.split('@')[0]}</span>.
              {isSuperAdmin
                ? "ברוך הבא למערכת הניהול המרכזית של AccessBell."
                : `יש לך ${businesses.length} עסקים פעילים במערכת.`
              }
            </p>
            {isSuperAdmin && (
              <div className="flex gap-4 flex-wrap mt-2 flex-row-reverse justify-center md:justify-start">
                <div className="bg-teal-900/40 backdrop-blur-sm border border-teal-500/20 px-6 py-3 rounded-2xl flex flex-col gap-1 text-center min-w-[120px]">
                  <span className="text-xs text-teal-200 font-bold uppercase tracking-wider">סה"כ עסקים</span>
                  <span className="text-2xl font-black text-white leading-none">{businesses.length}</span>
                </div>
                <div className="bg-teal-900/40 backdrop-blur-sm border border-teal-500/20 px-6 py-3 rounded-2xl flex flex-col gap-1 text-center min-w-[120px]">
                  <span className="text-xs text-teal-200 font-bold uppercase tracking-wider">משתמשים רשומים</span>
                  <span className="text-2xl font-black text-white leading-none">
                    {profiles.length ? profiles.filter((p: any) => p.status !== "deleted").length : "..."}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-2 px-6 py-3.5 bg-white text-teal-800 hover:bg-teal-50 rounded-2xl font-extrabold text-base sm:text-lg shadow-md hover:shadow-lg transition-all duration-205 active:scale-95 focus:outline-none"
            >
              <Plus size={20} strokeWidth={2.5} />
              <span>{showAddForm ? "סגור טופס" : "הקם עסק חדש"}</span>
            </button>
          </div>
        </div>
      </div>

      {isSuperAdmin && (
        <div className="flex border-b border-gray-200 mb-6 gap-2 justify-start flex-row-reverse">
          <button
            onClick={() => setActiveSubTab("stores")}
            className={`py-3 px-5 font-bold text-lg border-b-4 transition-all focus:outline-none ${activeSubTab === "stores"
              ? "border-teal-600 text-teal-700 font-extrabold"
              : "border-transparent text-gray-400 hover:text-teal-600"
              }`}
          >
            ניהול עסקים
          </button>
          <button
            onClick={() => setActiveSubTab("users")}
            className={`py-3 px-5 font-bold text-lg border-b-4 transition-all focus:outline-none ${activeSubTab === "users"
              ? "border-teal-600 text-teal-700 font-extrabold"
              : "border-transparent text-gray-400 hover:text-teal-600"
              }`}
          >
            ניהול משתמשים
          </button>
        </div>
      )}

      {isSuperAdmin && activeSubTab === "stores" && (
        <div className="mb-6 max-w-md mr-auto w-full">
          <input
            type="text"
            placeholder="חיפוש עסק לפי שם או כתובת..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full py-2.5 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all text-right font-medium"
          />
        </div>
      )}

      {/* Add Business Form */}
      {
        showAddForm && (
          <div className="w-full bg-white rounded-3xl shadow-xl border border-gray-150 p-6 sm:p-8 mb-8 text-right animate-fade-in">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-6 flex-row-reverse">
              <h3 className="text-2xl font-extrabold text-gray-800">
                {isSuperAdmin ? "הוספת עסק חדש למערכת" : "הקמת דף עסק חדש"}
              </h3>
              <button
                onClick={() => setShowAddForm(false)}
                className="text-gray-400 hover:text-gray-600 font-bold"
              >
                ביטול
              </button>
            </div>

            <form onSubmit={handleAddStore} className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Basic Fields */}
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5" htmlFor="add-biz-name">שם העסק *</label>
                    <input
                      id="add-biz-name"
                      type="text"
                      required
                      value={addName}
                      onChange={(e) => setAddName(e.target.value)}
                      className="w-full py-3 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all text-right font-medium"
                      placeholder="לדוגמה: קפה נגיש"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5" htmlFor="add-biz-address">כתובת העסק *</label>
                    <input
                      id="add-biz-address"
                      type="text"
                      required
                      value={addAddress}
                      onChange={(e) => setAddAddress(e.target.value)}
                      className="w-full py-3 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all text-right"
                      placeholder="לדוגמה: הרצל 10, תל אביב"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5" htmlFor="add-biz-phone">טלפון ליצירת קשר</label>
                    <input
                      id="add-biz-phone"
                      type="tel"
                      value={addPhone}
                      onChange={(e) => setAddPhone(e.target.value)}
                      className="w-full py-3 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all text-left"
                      dir="ltr"
                      placeholder="054-1234567"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1.5" htmlFor="add-biz-note">הנחיות נגישות למבקר</label>
                    <textarea
                      id="add-biz-note"
                      value={addNote}
                      onChange={(e) => setAddNote(e.target.value)}
                      className="w-full py-3 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all resize-none text-right font-medium"
                      rows={3}
                      placeholder="הסבר קצר על הנגישות (לדוגמה: יש רמפה בכניסה, שירותים נגישים מאחור)."
                    />
                  </div>
                </div>

                {/* Services Configuration */}
                <div className="bg-gray-50/60 border border-gray-200/80 rounded-3xl p-5 sm:p-6 overflow-y-auto max-h-[380px]">
                  <h4 className="font-extrabold text-gray-800 mb-4 text-base">שירותי עזרה לבחירה:</h4>
                  <div className="flex flex-col gap-5">
                    {CATEGORIES.map((cat) => {
                      const catServices = HELP_SERVICES.filter((s) => s.category === cat.key);
                      if (catServices.length === 0) return null;

                      return (
                        <div key={cat.key} className="border-b border-gray-150 pb-4 last:border-0 last:pb-0">
                          <p className="font-extrabold text-teal-700 text-sm mb-2.5">{cat.label}</p>
                          <div className="flex flex-col gap-2">
                            {catServices.map((svc) => {
                              const isMandatory = svc.isMandatory;
                              const isChecked = isMandatory ? true : addServices.includes(svc.id);
                              return (
                                <label
                                  key={svc.id}
                                  className={`flex items-center gap-2.5 text-sm justify-start flex-row-reverse select-none font-semibold p-1.5 rounded-xl transition-colors ${isMandatory
                                    ? "text-gray-400 bg-gray-100/50 cursor-not-allowed"
                                    : "text-gray-700 cursor-pointer hover:bg-white hover:text-teal-700"
                                    }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    disabled={isMandatory}
                                    onChange={(e) => {
                                      if (isMandatory) return;
                                      if (e.target.checked) {
                                        setAddServices([...addServices, svc.id]);
                                      } else {
                                        setAddServices(addServices.filter((id) => id !== svc.id));
                                      }
                                    }}
                                    className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500 cursor-pointer disabled:opacity-60"
                                  />
                                  <span className="flex-1 text-right flex items-center justify-between flex-row-reverse">
                                    {isMandatory && (
                                      <span className="bg-teal-50 text-teal-700 text-[10px] px-2 py-0.5 rounded-full font-bold border border-teal-100 mr-2 shrink-0">
                                        חובה
                                      </span>
                                    )}
                                    <span className="truncate">{svc.label}</span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 justify-end border-t border-gray-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-6 py-3 rounded-2xl bg-gray-100 text-gray-600 font-extrabold hover:bg-gray-200 transition-all text-base active:scale-95"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3 rounded-2xl bg-teal-600 text-white font-extrabold hover:bg-teal-700 transition-all disabled:opacity-50 text-base shadow-md hover:shadow-lg active:scale-95"
                >
                  {submitting ? "שומר..." : "צור עסק והפעל דף"}
                </button>
              </div>
              {addSuccess && (
                <div className="flex items-center gap-2 text-emerald-600 font-bold text-lg justify-center mt-2 animate-bounce">
                  <span>העסק נוסף בהצלחה!</span>
                  <CheckCircle size={22} />
                </div>
              )}
            </form>
          </div>
        )
      }

      {
        error && (
          <div className="bg-red-50 border border-red-200 rounded-3xl p-5 mb-6 text-red-800 text-right max-w-md w-full shadow-sm flex items-start gap-3">
            <AlertTriangle className="text-red-600 shrink-0 mt-0.5" size={24} />
            <div>
              <span className="font-extrabold text-lg block mb-1">שגיאה בטעינת המידע</span>
              <p className="text-sm text-gray-700">{error}</p>
            </div>
          </div>
        )
      }

      {
        loading ? (
          <div className="flex flex-col items-center py-20">
            <Clock size={40} className="animate-spin text-teal-600 mb-3" />
            <p className="text-gray-500 font-semibold">טוען עסקים...</p>
          </div>
        ) : activeSubTab === "stores" ? (
          <div className="w-full mb-8">
            <div className="flex items-center justify-between mb-6 flex-row-reverse">
              <h3 className="text-2xl font-extrabold text-gray-800">
                {isSuperAdmin ? "כל העסקים הרשומים במערכת" : "העסקים שלי"}
              </h3>
              <span className="text-sm text-gray-400 bg-gray-50 border border-gray-150 px-3 py-1 rounded-full font-bold">
                סה"כ: {businesses.length}
              </span>
            </div>

            {businesses.length === 0 ? (
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-12 text-center max-w-md mx-auto">
                <Store size={48} className="mx-auto text-gray-300 mb-4" />
                <p className="text-xl text-gray-400 font-bold mb-4">אין עסקים רשומים כרגע</p>
                <button
                  onClick={() => setShowAddForm(true)}
                  className="px-5 py-2.5 bg-teal-55 text-teal-700 hover:bg-teal-100 rounded-xl font-bold transition-all"
                >
                  לחץ כאן כדי להוסיף עסק
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredBusinesses.map((biz) => {
                  const isEditing = editingStoreId === biz.id;

                  if (isEditing) {
                    return (
                      <div key={biz.id} className="bg-white rounded-3xl shadow-lg border-2 border-teal-500 p-6 text-right transition-all animate-fade-in col-span-1 md:col-span-2 max-w-2xl mx-auto w-full">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-5 flex-row-reverse">
                          <h4 className="text-xl font-extrabold text-teal-700">עריכת פרטי העסק #{biz.id}</h4>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="text-gray-400 hover:text-gray-600 font-bold"
                          >
                            ביטול
                          </button>
                        </div>

                        <form onSubmit={handleUpdateStore} className="flex flex-col gap-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-3">
                              <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1" htmlFor={`edit-name-${biz.id}`}>שם העסק</label>
                                <input
                                  id={`edit-name-${biz.id}`}
                                  type="text"
                                  required
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="w-full py-2.5 px-3.5 rounded-xl border border-gray-300 text-base focus:border-teal-500 focus:outline-none transition-all text-right font-medium"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1" htmlFor={`edit-address-${biz.id}`}>כתובת</label>
                                <input
                                  id={`edit-address-${biz.id}`}
                                  type="text"
                                  required
                                  value={editAddress}
                                  onChange={(e) => setEditAddress(e.target.value)}
                                  className="w-full py-2.5 px-3.5 rounded-xl border border-gray-300 text-base focus:border-teal-500 focus:outline-none transition-all text-right"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1" htmlFor={`edit-phone-${biz.id}`}>טלפון</label>
                                <input
                                  id={`edit-phone-${biz.id}`}
                                  type="tel"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  className="w-full py-2.5 px-3.5 rounded-xl border border-gray-300 text-base focus:border-teal-500 focus:outline-none transition-all text-left"
                                  dir="ltr"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1" htmlFor={`edit-note-${biz.id}`}>הנחיות נגישות</label>
                                <textarea
                                  id={`edit-note-${biz.id}`}
                                  value={editNote}
                                  onChange={(e) => setEditNote(e.target.value)}
                                  className="w-full py-2.5 px-3.5 rounded-xl border border-gray-300 text-base focus:border-teal-500 focus:outline-none transition-all resize-none text-right font-medium"
                                  rows={3}
                                />
                              </div>
                            </div>

                            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 overflow-y-auto max-h-[300px]">
                              <h4 className="font-bold text-gray-800 mb-3 text-sm">שירותי עזרה:</h4>
                              <div className="flex flex-col gap-4">
                                {CATEGORIES.map((cat) => {
                                  const catServices = HELP_SERVICES.filter((s) => s.category === cat.key);
                                  if (catServices.length === 0) return null;

                                  return (
                                    <div key={cat.key} className="border-b border-gray-150 last:border-0 pb-3 last:pb-0">
                                      <p className="font-bold text-teal-700 text-xs mb-2">{cat.label}</p>
                                      <div className="flex flex-col gap-1.5">
                                        {catServices.map((svc) => {
                                          const isMandatory = svc.isMandatory;
                                          const isChecked = isMandatory ? true : editServices.includes(svc.id);
                                          return (
                                            <label
                                              key={svc.id}
                                              className={`flex items-center gap-2 text-xs justify-start flex-row-reverse select-none font-semibold p-1 rounded hover:bg-white transition-colors ${isMandatory ? "text-gray-400 cursor-not-allowed" : "text-gray-700 cursor-pointer"
                                                }`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                disabled={isMandatory}
                                                onChange={(e) => {
                                                  if (isMandatory) return;
                                                  if (e.target.checked) {
                                                    setEditServices([...editServices, svc.id]);
                                                  } else {
                                                    setEditServices(editServices.filter((id) => id !== svc.id));
                                                  }
                                                }}
                                                className="w-3.5 h-3.5 rounded border-gray-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                                              />
                                              <span className="flex-1 text-right flex items-center justify-between flex-row-reverse">
                                                {isMandatory && (
                                                  <span className="bg-teal-50 text-teal-700 text-[9px] px-1.5 py-0.2 rounded-full font-bold">
                                                    חובה
                                                  </span>
                                                )}
                                                <span>{svc.label}</span>
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="flex gap-2 justify-end mt-2">
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="py-2.5 px-4 rounded-xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200 transition-all text-sm"
                            >
                              ביטול
                            </button>
                            <button
                              type="submit"
                              disabled={submitting}
                              className="py-2.5 px-6 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 transition-all text-sm shadow-sm"
                            >
                              {submitting ? "שומר..." : "שמור שינויים"}
                            </button>
                          </div>
                          {editSuccess && (
                            <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-base justify-center mt-2 animate-bounce">
                              <span>השינויים נשמרו!</span>
                              <CheckCircle size={18} />
                            </div>
                          )}
                        </form>
                      </div>
                    );
                  }

                  return (
                    <div key={biz.id} className="group bg-white rounded-3xl shadow-sm border border-gray-150 p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 text-right relative flex flex-col justify-between overflow-hidden">
                      {/* Teal top accent line */}
                      <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-teal-500 to-cyan-500"></div>

                      {/* Header */}
                      <div>
                        <div className="flex items-start justify-between mb-4 flex-row-reverse gap-3">
                          <div className="flex items-center gap-2 flex-row-reverse pl-6">
                            <p className="text-xl font-extrabold text-gray-800 leading-snug group-hover:text-teal-700 transition-colors">{biz.name}</p>
                            <span className="text-[10px] font-mono text-gray-400 bg-gray-50 border border-gray-100 px-2 py-0.5 rounded-lg shrink-0" dir="ltr">
                              #{biz.id}
                            </span>
                          </div>

                          {/* Delete button (trash icon) */}
                          <button
                            onClick={() => handleDeleteStore(biz.id)}
                            className="p-2 bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-700 rounded-xl transition-all shadow-sm shrink-0"
                            title="מחק עסק"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Info lines */}
                        <div className="flex flex-col gap-2.5 mb-5">
                          {isSuperAdmin && (
                            <div className="flex flex-col gap-1.5 mb-2.5">
                              <div className="text-xs font-bold text-teal-850 bg-teal-50/50 border border-teal-100 rounded-2xl p-2.5 flex items-center gap-2 justify-end font-sans" dir="rtl">
                                <span className="truncate text-right flex-1">
                                  בעלים: {(() => {
                                    const ownerProfile = profiles.find(p => p.id === biz.owner_id);
                                    if (ownerProfile) {
                                      return ownerProfile.full_name || ownerProfile.email;
                                    }
                                    return biz.owner_id || "אין שיוך";
                                  })()}
                                </span>

                              </div>
                              {biz.owner_id && !profiles.find(p => p.id === biz.owner_id) && (
                                <OwnerProfileCreator ownerId={biz.owner_id} onProfileCreated={fetchAllProfiles} />
                              )}
                            </div>
                          )}
                          <div className="text-gray-500 text-sm flex items-center gap-2 justify-end">
                            <span className="font-semibold">{biz.address}</span>
                            <div className="w-7 h-7 rounded-lg bg-teal-50/60 flex items-center justify-center text-teal-600 shrink-0">
                              <MapPin size={15} />
                            </div>
                          </div>

                          {biz.phone && (
                            <div className="text-gray-500 text-sm flex items-center gap-2 justify-end">
                              <span dir="ltr" className="font-semibold">{biz.phone}</span>
                              <div className="w-7 h-7 rounded-lg bg-teal-50/60 flex items-center justify-center text-teal-600 shrink-0">
                                <Phone size={15} />
                              </div>
                            </div>
                          )}

                          {biz.accessibility_note && (
                            <div className="bg-amber-50/60 border border-amber-100/80 rounded-2xl p-3.5 text-xs text-amber-900 leading-relaxed flex items-start gap-2 justify-end mt-1.5">
                              <p className="flex-1">{biz.accessibility_note}</p>
                              <div className="w-6 h-6 rounded-md bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 mt-0.5">
                                <Accessibility size={13} />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-2.5 border-t border-gray-100 pt-4 mt-auto">
                        <div className="flex gap-2">
                          <button
                            onClick={() => onNavigate({ kind: "visitor", businessId: biz.id })}
                            className="flex-1 py-3 rounded-2xl bg-gray-50 hover:bg-gray-100 border border-gray-250 text-gray-700 text-sm font-extrabold transition-all duration-200 active:scale-95 flex items-center justify-center gap-1.5"
                          >
                            <HelpCircle size={16} />
                            <span>דף מבקר</span>
                          </button>
                          <button
                            onClick={() => onNavigate({ kind: "dashboard", businessId: biz.id })}
                            className="flex-1 py-3 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 hover:from-teal-700 hover:to-teal-600 text-white text-sm font-extrabold shadow-sm hover:shadow transition-all duration-200 active:scale-95 flex items-center justify-center gap-1.5"
                          >
                            <TrendingUp size={16} />
                            <span>לוח ניהול</span>
                          </button>
                        </div>

                        <button
                          onClick={() => handleStartEdit(biz)}
                          className="w-full py-2.5 rounded-2xl bg-gray-50/30 hover:bg-gray-50 border border-gray-200 text-gray-600 hover:text-gray-800 text-xs font-bold transition-all duration-150 focus:outline-none"
                        >
                          ערוך פרטי עסק
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full mb-8">
            {/* Search bar for Users */}
            <div className="mb-6 max-w-md mr-auto w-full">
              <input
                type="text"
                placeholder="חיפוש משתמש לפי אימייל או שם..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                className="w-full py-2.5 px-4 rounded-2xl border border-gray-200 text-base focus:border-teal-500 focus:ring-2 focus:ring-teal-200 focus:outline-none transition-all text-right font-medium"
              />
            </div>

            {profilesLoading ? (
              <div className="flex flex-col items-center py-20 bg-white rounded-3xl border border-gray-150">
                <Clock size={40} className="animate-spin text-teal-600 mb-3" />
                <p className="text-gray-500 font-semibold">טוען משתמשים...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-right w-full">
                {/* Box 1: Super Admins */}
                <div className="bg-white rounded-3xl shadow-md border-2 border-gray-150 p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b-2 border-gray-150 pb-5 mb-5 flex-row-reverse">
                      <h3 className="text-2xl font-black text-gray-900">מנהלי על</h3>
                      <span className="text-sm font-black bg-red-50 text-red-750 border-2 border-red-200 px-3 py-1 rounded-full">
                        סה"כ: {filteredProfiles.filter((p: any) => p.role === "super_admin").length}
                      </span>
                    </div>

                    <div className="flex flex-col gap-5 max-h-[700px] overflow-y-auto pr-1">
                      {filteredProfiles.filter((p: any) => p.role === "super_admin").length === 0 ? (
                        <p className="text-gray-400 font-bold text-center py-10 text-lg">לא נמצאו מנהלי על</p>
                      ) : (
                        filteredProfiles.filter((p: any) => p.role === "super_admin").map((p: any) => {
                          const isSelf = p.id === session?.user?.id;
                          return (
                            <div key={p.id} className="p-6 rounded-2xl border-2 border-gray-150 hover:bg-gray-50/50 transition-all bg-white shadow-sm flex flex-col gap-5 text-right">
                              <div className="flex items-center justify-between flex-row-reverse gap-4">
                                <div className="text-right flex-1">
                                  <p className="font-extrabold text-gray-900 text-xl break-all">
                                    {p.full_name || "ללא שם"}
                                  </p>
                                  <p className="text-xs text-gray-500 font-semibold break-all" dir="ltr">
                                    {p.email}
                                  </p>
                                </div>
                                {isSelf && (
                                  <span className="text-xs bg-teal-50 text-teal-705 border-2 border-teal-200 px-3 py-0.5 rounded-full font-black shrink-0">אני</span>
                                )}
                              </div>

                              {!isSelf && (
                                <div className="border-t-2 border-gray-100 pt-4 w-full grid grid-cols-2 gap-2">
                                  <button
                                    onClick={() => handleUpdateUserRole(p.id, "store_admin")}
                                    className="text-xs sm:text-sm font-black py-3 px-1 rounded-2xl border-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 transition-all active:scale-95 shadow-sm"
                                  >
                                    שנמך למנהל עסק
                                  </button>
                                  <button
                                    onClick={() => handleDeleteUser(p.id)}
                                    className="text-xs sm:text-sm font-black py-3 px-1 rounded-2xl border-2 bg-red-50 hover:bg-red-100 text-red-800 border-red-300 transition-all active:scale-95 shadow-sm"
                                  >
                                    מחק
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Box 2: Store Admins */}
                <div className="bg-white rounded-3xl shadow-md border-2 border-gray-150 p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b-2 border-gray-150 pb-5 mb-5 flex-row-reverse">
                      <h3 className="text-2xl font-black text-gray-900">מנהלי עסקים</h3>
                      <span className="text-sm font-black bg-teal-50 text-teal-755 border-2 border-teal-200 px-3 py-1 rounded-full">
                        סה"כ: {filteredProfiles.filter((p: any) => p.role !== "super_admin").length}
                      </span>
                    </div>

                    <div className="flex flex-col gap-5 max-h-[700px] overflow-y-auto pr-1">
                      {filteredProfiles.filter((p: any) => p.role !== "super_admin").length === 0 ? (
                        <p className="text-gray-400 font-bold text-center py-10 text-lg">לא נמצאו מנהלי עסקים</p>
                      ) : (
                        filteredProfiles.filter((p: any) => p.role !== "super_admin").map((p: any) => {
                          return (
                            <div key={p.id} className="p-6 rounded-2xl border-2 border-gray-150 hover:bg-gray-50/50 transition-all bg-white shadow-sm flex flex-col gap-5 text-right">
                              <div className="flex items-center justify-between flex-row-reverse gap-4">
                                <div className="text-right flex-1">
                                  <p className="font-extrabold text-gray-900 text-xl break-all">
                                    {p.full_name || "ללא שם"}
                                  </p>
                                  <p className="text-xs text-gray-500 font-semibold break-all" dir="ltr">
                                    {p.email}
                                  </p>
                                </div>
                                {p.status === "banned" && (
                                  <span className="text-xs bg-red-50 text-red-750 border-2 border-red-200 px-3 py-0.5 rounded-full font-black shrink-0">חסום</span>
                                )}
                              </div>

                              <div className="border-t-2 border-gray-100 pt-4 w-full grid grid-cols-3 gap-2">
                                <button
                                  onClick={() => handleUpdateUserStatus(p.id, p.status === "banned" ? "active" : "banned")}
                                  className={`text-xs sm:text-sm font-black py-3 px-1 rounded-2xl border-2 transition-all active:scale-95 shadow-sm ${p.status === "banned"
                                      ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300"
                                      : "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300"
                                    }`}
                                >
                                  {p.status === "banned" ? "בטל חסימה" : "חסום משתמש"}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(p.id)}
                                  className="text-xs sm:text-sm font-black py-3 px-1 rounded-2xl border-2 bg-red-50 hover:bg-red-100 text-red-800 border-red-300 transition-all active:scale-95 shadow-sm"
                                >
                                  מחק
                                </button>
                                <button
                                  onClick={() => handleUpdateUserRole(p.id, "super_admin")}
                                  className="text-xs sm:text-sm font-black py-3 px-1 rounded-2xl border-2 bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-300 transition-all active:scale-95 shadow-sm shrink-0"
                                >
                                  שדרג
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      }
    </div>
  );
}

// ─── Visitor Page ──────────────────────────────────────────────────
function VisitorPage({ businessId }: { businessId: string }) {
  const [selectedType, setSelectedType] = useState("call_staff_general");
  const [customText, setCustomText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState<string | null>(null);
  const [hasLiked, setHasLiked] = useState(false);
  const [likeSubmitting, setLikeSubmitting] = useState(false);

  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchBusiness = async () => {
      try {
        const { data, error } = await supabase
          .from("stores")
          .select("*")
          .eq("id", businessId)
          .single();

        if (error) throw error;
        setBusiness(data);
      } catch (err: any) {
        console.error(err);
        setError("העסק המבוקש לא נמצא במערכת");
      } finally {
        setLoading(false);
      }
    };
    fetchBusiness();
  }, [businessId]);

  // Real-time tracking of submitted request status
  useEffect(() => {
    if (!submittedRequestId) return;

    const channel = supabase
      .channel(`visitor_request:${submittedRequestId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "requests",
          filter: `id=eq.${submittedRequestId}`,
        },
        (payload) => {
          if (payload.new && payload.new.status) {
            setRequestStatus(payload.new.status);
          }
        }
      )
      .subscribe();

    const interval = setInterval(async () => {
      try {
        const { data, error } = await supabase
          .from("requests")
          .select("status")
          .eq("id", submittedRequestId)
          .single();
        if (!error && data) {
          setRequestStatus(data.status);
        }
      } catch (err) {
        console.error("Error polling request status:", err);
      }
    }, 5000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [submittedRequestId]);

  const handleSubmit = async () => {
    if (submitting) return;

    let requestVal = selectedType;
    if (selectedType === "custom_request") {
      if (!customText.trim()) {
        alert("אנא פרט את הבקשה שלך בשדה הטקסט החופשי");
        return;
      }
      requestVal = `custom:${customText.trim()}`;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from("requests")
        .insert({
          business_id: businessId,
          request_type: requestVal,
          status: "ממתין",
        })
        .select();

      if (error) throw error;

      const insertedRow = data && data[0];
      if (insertedRow) {
        setSubmittedRequestId(insertedRow.id);
        setRequestStatus(insertedRow.status);
      } else {
        setRequestStatus("ממתין");
      }
      setSubmitted(true);
    } catch (err: any) {
      alert("שגיאה בשליחת הבקשה: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async () => {
    if (!submittedRequestId || likeSubmitting || hasLiked) return;
    setLikeSubmitting(true);
    try {
      const { error } = await supabase
        .from("request_likes")
        .insert({
          request_id: submittedRequestId,
          business_id: businessId,
          liked: true
        });

      if (error) {
        if (error.code !== "23505") { // unique constraint violation
          throw error;
        }
      }
      setHasLiked(true);
    } catch (err: any) {
      console.error("Error submitting like:", err);
      setHasLiked(true); // local fallback
    } finally {
      setLikeSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center py-20">
        <Clock size={36} className="animate-spin text-teal-600 mb-3" />
        <p className="text-gray-500 font-semibold">טוען נתוני עסק...</p>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="flex flex-col items-center text-center px-6 pt-12 pb-4">
        <AlertTriangle size={48} className="text-amber-500 mb-4 animate-bounce" />
        <h2 className="text-2xl font-bold text-gray-800 mb-2">עסק לא נמצא</h2>
        <p className="text-lg text-gray-500">מזהה העסק &quot;{businessId}&quot; אינו קיים במערכת</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center px-6 pt-12 pb-6 animate-fade-in max-w-lg mx-auto">
        {requestStatus === "ממתין" && (
          <>
            <div className="w-24 h-24 rounded-full bg-amber-50 border-4 border-amber-300 flex items-center justify-center mb-6 animate-pulse">
              <Clock size={48} className="text-amber-600 animate-spin" style={{ animationDuration: "3s" }} />
            </div>
            <h2 className="text-3xl font-extrabold text-amber-700 mb-4">הבקשה נשלחה!</h2>
            <p className="text-xl text-gray-700 leading-relaxed mb-8">
              הבקשה התקבלה במערכת. אנו ממתינים שבית העסק יאשר אותה ויגיע לסייע.
            </p>
          </>
        )}

        {requestStatus === "בטיפול" && (
          <>
            <div className="w-24 h-24 rounded-full bg-blue-50 border-4 border-blue-300 flex items-center justify-center mb-6 animate-bounce">
              <UserCheck size={48} className="text-blue-600" />
            </div>
            <h2 className="text-3xl font-extrabold text-blue-700 mb-4">עובד בדרך אליכם!</h2>
            <p className="text-xl text-gray-700 leading-relaxed mb-8 font-semibold">
              בית העסק ראה את הבקשה ואיש צוות יוצא לסייע לכם ברגעים אלו.
            </p>
          </>
        )}

        {requestStatus === "טופל" && (
          <>
            <div className="w-24 h-24 rounded-full bg-emerald-50 border-4 border-emerald-300 flex items-center justify-center mb-6">
              <CheckCircle size={48} className="text-emerald-600" />
            </div>
            <h2 className="text-3xl font-extrabold text-emerald-700 mb-4">טופל בהצלחה!</h2>
            <p className="text-xl text-gray-700 leading-relaxed mb-6">
              שמחנו לעזור לכם!
            </p>

            {/* Satisfaction / Likes feedback system */}
            <div className="bg-teal-50 border border-teal-200 rounded-3xl p-6 w-full mb-8 shadow-sm text-center">
              {!hasLiked ? (
                <>
                  <p className="text-lg font-bold text-teal-800 mb-4">האם השירות עזר לכם?</p>
                  <button
                    onClick={handleLike}
                    disabled={likeSubmitting}
                    className="w-full py-4 px-6 rounded-2xl bg-teal-600 text-white text-xl font-extrabold shadow-md hover:bg-teal-700 hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none flex items-center justify-center gap-2"
                  >
                    <ThumbsUp size={24} />
                    <span>תודה, קיבלתי עזרה 👍</span>
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 animate-fade-in">
                  <Heart size={36} className="text-red-500 fill-red-500 animate-bounce" />
                  <p className="text-xl font-extrabold text-teal-900">תודה רבה על הפרגון!</p>
                  <p className="text-base font-semibold text-teal-700">הפידבק שלך הועבר לבית העסק ויסייע להם להמשיך ולהשתפר.</p>
                </div>
              )}
            </div>
          </>
        )}

        <button
          onClick={() => {
            setSubmitted(false);
            setSubmittedRequestId(null);
            setRequestStatus(null);
            setHasLiked(false);
            setCustomText("");
            setSelectedType("call_staff_general");
          }}
          className="w-full py-3.5 px-6 rounded-2xl bg-gray-100 text-gray-700 text-lg font-bold hover:bg-gray-200 hover:text-gray-900 transition-all focus:outline-none border border-gray-300"
        >
          שליחת בקשה נוספת
        </button>
      </div>
    );
  }

  return (
    <div className="px-6 pt-8 pb-4">
      <div className="text-center mb-4">
        <span className="inline-block px-3 py-1 rounded-full text-sm font-bold bg-teal-100 text-teal-700 border border-teal-200">
          /store/{businessId}
        </span>
      </div>
      <h2 className="text-3xl font-extrabold text-gray-900 mb-6 text-center">בקשת סיוע ונגישות</h2>

      {/* Business details card */}
      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 mb-8 text-right">
        <h3 className="text-2xl font-bold text-teal-700 mb-3">{business.name}</h3>
        <div className="flex items-center gap-2 text-lg text-gray-600 mb-2 justify-end">
          <span>{business.address}</span>
          <MapPin size={20} className="text-teal-500 shrink-0" />
        </div>
        {business.phone && (
          <div className="flex items-center gap-2 text-lg text-gray-600 mb-3 justify-end">
            <span dir="ltr">{business.phone}</span>
            <Phone size={20} className="text-teal-500 shrink-0" />
          </div>
        )}
        {business.accessibility_note && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-lg text-amber-800 leading-relaxed">
            <Accessibility size={20} className="inline ml-1 text-amber-600" />
            {business.accessibility_note}
          </div>
        )}
      </div>

      <h3 className="text-xl font-bold text-gray-800 mb-5 text-right">בחר את סוג העזרה הנדרשת</h3>

      {/* Help services grouped by categories */}
      <div className="flex flex-col gap-6 mb-8">
        {CATEGORIES.map((cat) => {
          const catServices = HELP_SERVICES.filter((svc) => {
            if (svc.category !== cat.key) return false;
            if (svc.isMandatory) return true;
            return business.enabled_services?.includes(svc.id);
          });

          if (catServices.length === 0) return null;

          return (
            <div key={cat.key} className="text-right">
              <h4 className="text-lg font-bold text-teal-800 mb-3 border-r-4 border-teal-600 pr-2">{cat.label}</h4>
              <div className="grid grid-cols-2 gap-3">
                {catServices.map((svc) => {
                  const Icon = svc.icon;
                  const isSelected = selectedType === svc.id;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSelectedType(svc.id)}
                      className={`flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-2xl border-2 text-base font-bold transition-all duration-200 focus:outline-none ${isSelected
                        ? "border-teal-500 bg-teal-50 text-teal-700 shadow-md scale-102"
                        : "border-gray-200 bg-white text-gray-600 hover:border-teal-300 hover:bg-teal-50/50"
                        }`}
                    >
                      <Icon size={24} />
                      <span className="text-center leading-snug">{svc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Free description text area */}
      {selectedType === "custom_request" && (
        <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-6 text-right animate-fade-in">
          <label className="block text-base font-bold text-gray-700 mb-2" htmlFor="custom-details">
            פרט את הצורך או הבקשה שלך כאן:
          </label>
          <textarea
            id="custom-details"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            required
            rows={3}
            className="w-full py-2.5 px-4 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-right font-medium resize-none"
            placeholder="לדוגמה: הבאת כוס מים / ליווי בכניסה לפרסונה בכיסא גלגלים..."
          />
        </div>
      )}

      {/* Submit button */}
      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full py-6 rounded-2xl bg-gradient-to-l from-red-600 to-red-500 text-white text-2xl font-extrabold shadow-xl hover:from-red-700 hover:to-red-600 transition-all duration-200 focus:outline-none active:scale-[0.98] animate-pulse disabled:opacity-50"
      >
        <Bell size={28} className="inline ml-2" />
        אני בחוץ וצריך עזרה
      </button>
    </div>
  );
}

// ─── Business Dashboard ────────────────────────────────────────────
function DashboardPage({
  businessId,
  session,
  profile,
  profileLoading,
}: {
  businessId: string;
  session: any;
  profile: any;
  profileLoading: boolean;
}) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [likes, setLikes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<"requests" | "stats">("requests");

  // Connection & realtime debugging states
  const [requestsStatus, setRequestsStatus] = useState<string>("CONNECTING");
  const [likesStatus, setLikesStatus] = useState<string>("CONNECTING");
  const [realtimeError, setRealtimeError] = useState<string | null>(null);

  const getRequestLabel = (type: string) => {
    if (type.startsWith("custom:")) {
      return `בקשה אחרת: ${type.replace("custom:", "").trim()}`;
    }
    return HELP_SERVICES.find((h) => h.id === type)?.label || type;
  };

  const formatDuration = (ms: number) => {
    if (isNaN(ms) || ms <= 0) return "--";
    const totalSeconds = Math.round(ms / 1000);
    if (totalSeconds < 60) {
      return `${totalSeconds} שניות`;
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (seconds === 0) {
      return `${minutes} דקות`;
    }
    return `${minutes} דק' ו-${seconds} שנ'`;
  };

  // Load business, requests & likes
  const loadDashboardData = useCallback(async () => {
    console.log("Dashboard: loadDashboardData started for business:", businessId);
    try {
      console.log("Dashboard: Fetching store data...");
      const { data: bizData, error: bizErr } = await supabase
        .from("stores")
        .select("*")
        .eq("id", businessId)
        .single();

      console.log("Dashboard: Store query returned:", { bizData, bizErr });
      if (bizErr) throw bizErr;
      if (!bizData) {
        throw new Error("העסק המבוקש לא נמצא במערכת.");
      }
      setBusiness(bizData);

      // Verify Authorization: Store Owner or Super Admin
      const isSuperAdmin = profile?.role === "super_admin";
      const isOwner = bizData.owner_id === session?.user?.id;
      console.log("Dashboard: Auth check:", { isSuperAdmin, isOwner, ownerId: bizData.owner_id, userId: session?.user?.id });

      if (!isSuperAdmin && !isOwner) {
        console.warn("Dashboard: Access Denied!");
        setError("אין לך הרשאת גישה ללוח ניהול של עסק זה.");
        setAuthChecking(false);
        setLoading(false);
        return;
      }
      setAuthChecking(false);

      // Load Requests
      console.log("Dashboard: Fetching requests...");
      const { data: reqData, error: reqErr } = await supabase
        .from("requests")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: true });

      console.log("Dashboard: Requests query returned:", { reqDataCount: reqData?.length, reqErr });
      if (reqErr) throw reqErr;
      setRequests(reqData || []);

      // Load Likes defensively
      let loadedLikes: any[] = [];
      try {
        console.log("Dashboard: Fetching likes...");
        const { data: likesData, error: likesErr } = await supabase
          .from("request_likes")
          .select("*")
          .eq("business_id", businessId);
        console.log("Dashboard: Likes query returned:", { likesDataCount: likesData?.length, likesErr });
        if (!likesErr && likesData) {
          loadedLikes = likesData;
        }
      } catch (likesTableError) {
        console.warn("request_likes table may not exist yet:", likesTableError);
      }
      setLikes(loadedLikes);
      console.log("Dashboard: loadDashboardData successfully completed!");
    } catch (err: any) {
      console.error("Dashboard: loadDashboardData caught error:", err);
      setError(err.message || "שגיאה בטעינת הנתונים");
      setAuthChecking(false);
    } finally {
      setLoading(false);
    }
  }, [businessId, session, profile]);

  useEffect(() => {
    console.log("Dashboard: useEffect triggered. session exists:", !!session, "profileLoading:", profileLoading);
    if (session && !profileLoading) {
      loadDashboardData();
    } else if (!session && !profileLoading) {
      console.log("Dashboard: No session and not loading profile, stopping loader");
      setAuthChecking(false);
      setLoading(false);
    }
  }, [session, profileLoading, loadDashboardData]);

  // Realtime subscription setup
  useEffect(() => {
    if (!session || error || authChecking || !business) return;

    console.log("Dashboard: Subscribing to realtime channels...");
    // Requests realtime subscription (listening to all changes, filtering client-side)
    const requestsChannel = supabase
      .channel(`requests_realtime:${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "requests"
        },
        async (payload) => {
          console.log("Realtime: requests change event received:", payload);
          const newBizId = payload.new ? (payload.new as any).business_id : null;
          const oldBizId = payload.old ? (payload.old as any).business_id : null;

          if (String(newBizId) === String(businessId) || String(oldBizId) === String(businessId)) {
            console.log("Realtime Match for businessId in requests, refetching...");
            const { data } = await supabase
              .from("requests")
              .select("*")
              .eq("business_id", businessId)
              .order("created_at", { ascending: true });
            if (data) {
              setRequests(data);
            }
          }
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: requests subscription status: ${status}`, err || "");
        setRequestsStatus(status);
        if (err) {
          setRealtimeError(err.message || String(err));
        }
      });

    // Likes realtime subscription (listening to all changes, filtering client-side)
    const likesChannel = supabase
      .channel(`likes_realtime:${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "request_likes"
        },
        async (payload) => {
          console.log("Realtime: likes change event received:", payload);
          const newBizId = payload.new ? (payload.new as any).business_id : null;
          const oldBizId = payload.old ? (payload.old as any).business_id : null;

          if (String(newBizId) === String(businessId) || String(oldBizId) === String(businessId)) {
            console.log("Realtime Match for businessId in likes, refetching...");
            try {
              const { data } = await supabase
                .from("request_likes")
                .select("*")
                .eq("business_id", businessId);
              if (data) {
                setLikes(data);
              }
            } catch (e) {
              console.warn(e);
            }
          }
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: likes subscription status: ${status}`, err || "");
        setLikesStatus(status);
        if (err) {
          setRealtimeError(err.message || String(err));
        }
      });

    return () => {
      console.log("Dashboard: Cleaning up realtime channels...");
      supabase.removeChannel(requestsChannel);
      supabase.removeChannel(likesChannel);
    };
  }, [businessId, session, error, authChecking, business]);

  // Fallback Polling (runs every 5 seconds to query requests/likes)
  useEffect(() => {
    if (!session || error || authChecking || !business) return;

    console.log("Dashboard: Starting fallback polling...");
    const interval = setInterval(async () => {
      try {
        const { data: reqData } = await supabase
          .from("requests")
          .select("*")
          .eq("business_id", businessId)
          .order("created_at", { ascending: true });
        if (reqData) {
          setRequests(reqData);
        }

        const { data: likesData } = await supabase
          .from("request_likes")
          .select("*")
          .eq("business_id", businessId);
        if (likesData) {
          setLikes(likesData);
        }
      } catch (pollErr) {
        console.warn("Dashboard: Poll fallback failed:", pollErr);
      }
    }, 5000);

    return () => {
      console.log("Dashboard: Stopping fallback polling...");
      clearInterval(interval);
    };
  }, [businessId, session, profile, error, authChecking, business]);

  const pendingCount = requests.filter((r) => r.status === "ממתין").length;

  const updateStatus = async (id: string, status: string) => {
    try {
      const updateData: any = { status };
      if (status === "בטיפול") {
        updateData.seen_at = new Date().toISOString();
      } else if (status === "טופל") {
        updateData.completed_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("requests")
        .update(updateData)
        .eq("id", id);

      if (error) {
        // Fallback in case of missing columns in older DB schema
        console.warn("Retrying update status only due to timestamp error:", error);
        const { error: retryError } = await supabase
          .from("requests")
          .update({ status })
          .eq("id", id);
        if (retryError) throw retryError;

        setRequests((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status } : r))
        );
      } else {
        setRequests((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status, ...updateData } : r))
        );
      }
    } catch (err: any) {
      alert("שגיאה בעדכון הסטטוס: " + err.message);
    }
  };

  if (loading || authChecking) {
    return (
      <div className="flex flex-col items-center py-20">
        <Clock size={36} className="animate-spin text-teal-600 mb-3" />
        <p className="text-gray-500 font-semibold">בודק הרשאות וטוען נתונים...</p>

        {/* Debug Box to help identify the freeze reason */}
        <div className="mt-8 p-4 bg-gray-100 border border-gray-300 rounded-xl text-left font-mono text-xs max-w-md w-full" dir="ltr">
          <p className="font-bold border-b border-gray-300 pb-1 mb-1">Debug Info:</p>
          <p>businessId: {businessId}</p>
          <p>loading: {String(loading)}</p>
          <p>authChecking: {String(authChecking)}</p>
          <p>error: {error || "null"}</p>
          <p>hasSession: {String(!!session)}</p>
          <p>hasProfile: {String(!!profile)}</p>
          <p>hasBusiness: {String(!!business)}</p>
        </div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="flex flex-col items-center text-center px-6 pt-12 pb-4">
        <AlertTriangle size={48} className="text-red-500 mb-4 animate-pulse" />
        <h2 className="text-2xl font-bold text-gray-800 mb-2">גישה נדחתה</h2>
        <p className="text-lg text-gray-600">{error || "העסק לא נמצא"}</p>
      </div>
    );
  }

  // --- Statistics Calculation ---
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOf30DaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const responseTimeRequests = requests.filter((r) => r.created_at && r.seen_at);
  const resolutionTimeRequests = requests.filter((r) => r.created_at && r.completed_at);

  // Overall Average Response Time
  const avgResponseTimeOverall =
    responseTimeRequests.length > 0
      ? responseTimeRequests.reduce((acc, r) => acc + (new Date(r.seen_at!).getTime() - new Date(r.created_at).getTime()), 0) /
      responseTimeRequests.length
      : 0;

  // Today Average Response Time
  const responseTimeToday = responseTimeRequests.filter((r) => new Date(r.created_at) >= startOfToday);
  const avgResponseTimeToday =
    responseTimeToday.length > 0
      ? responseTimeToday.reduce((acc, r) => acc + (new Date(r.seen_at!).getTime() - new Date(r.created_at).getTime()), 0) /
      responseTimeToday.length
      : 0;

  // Weekly Average Response Time
  const responseTimeWeek = responseTimeRequests.filter((r) => new Date(r.created_at) >= startOfWeek);
  const avgResponseTimeWeek =
    responseTimeWeek.length > 0
      ? responseTimeWeek.reduce((acc, r) => acc + (new Date(r.seen_at!).getTime() - new Date(r.created_at).getTime()), 0) /
      responseTimeWeek.length
      : 0;

  // Overall Average Resolution Time
  const avgResolutionTimeOverall =
    resolutionTimeRequests.length > 0
      ? resolutionTimeRequests.reduce((acc, r) => acc + (new Date(r.completed_at!).getTime() - new Date(r.created_at).getTime()), 0) /
      resolutionTimeRequests.length
      : 0;

  // Counts
  const completedCount = requests.filter((r) => r.status === "טופל").length;
  const pendingRequestsCount = requests.filter((r) => r.status === "ממתין").length;
  const activeRequestsCount = requests.filter((r) => r.status === "ממתין" || r.status === "בטיפול").length;
  const totalRequests = requests.length;
  const completionRate = totalRequests > 0 ? Math.round((completedCount / totalRequests) * 100) : 0;

  // Likes Calculations
  const totalLikesCount = likes.length;
  const satisfactionRate = completedCount > 0 ? Math.round((totalLikesCount / completedCount) * 100) : 0;
  const likesThisWeek = likes.filter((l) => new Date(l.liked_at) >= startOfWeek).length;
  const likesThisMonth = likes.filter((l) => new Date(l.liked_at) >= startOf30DaysAgo).length;

  return (
    <div className="px-6 pt-8 pb-4 text-right max-w-4xl mx-auto">
      <div className="text-center mb-4 flex flex-col items-center gap-2">
        <span className="inline-block px-3 py-1 rounded-full text-sm font-bold bg-cyan-100 text-cyan-700 border border-cyan-200">
          /dashboard/{businessId}
        </span>
        <div className="flex gap-4 text-xs font-semibold mt-1">
          <span className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${requestsStatus === "SUBSCRIBED" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`}></span>
            <span>חיבור בקשות: {requestsStatus === "SUBSCRIBED" ? "פעיל" : requestsStatus}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${likesStatus === "SUBSCRIBED" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`}></span>
            <span>חיבור לייקים: {likesStatus === "SUBSCRIBED" ? "פעיל" : likesStatus}</span>
          </span>
        </div>
        {realtimeError && (
          <p className="text-xs text-red-500 font-bold bg-red-50 border border-red-200 px-3 py-1 rounded-lg">
            שגיאת חיבור: {realtimeError}
          </p>
        )}
      </div>
      <h2 className="text-3xl font-extrabold text-gray-900 mb-6 text-center">לוח ניהול עסק</h2>

      {/* Business details */}
      <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 mb-6">
        <h3 className="text-2xl font-bold text-teal-700 mb-2">{business.name}</h3>
        <div className="flex items-center gap-2 text-lg text-gray-600 mb-1 justify-end">
          <span>{business.address}</span>
          <MapPin size={20} className="text-teal-500 shrink-0" />
        </div>
        {business.phone && (
          <div className="flex items-center gap-2 text-lg text-gray-600 justify-end">
            <span dir="ltr">{business.phone}</span>
            <Phone size={20} className="text-teal-500 shrink-0" />
          </div>
        )}
      </div>

      {/* Tabs navigation */}
      <div className="flex border-b border-gray-200 mb-6 flex-row-reverse">
        <button
          onClick={() => setActiveTab("requests")}
          className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-lg transition-all focus:outline-none ${activeTab === "requests"
            ? "border-teal-600 text-teal-700 bg-teal-50/50 rounded-t-xl"
            : "border-transparent text-gray-500 hover:text-teal-600 hover:bg-gray-50 rounded-t-xl"
            }`}
        >
          <Bell size={20} />
          <span>בקשות וסריקה</span>
          {pendingCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full animate-bounce">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("stats")}
          className={`flex items-center gap-2 px-6 py-3 border-b-2 font-bold text-lg transition-all focus:outline-none ${activeTab === "stats"
            ? "border-teal-600 text-teal-700 bg-teal-50/50 rounded-t-xl"
            : "border-transparent text-gray-500 hover:text-teal-600 hover:bg-gray-50 rounded-t-xl"
            }`}
        >
          <TrendingUp size={20} />
          <span>ביצועים ושביעות רצון</span>
        </button>
      </div>

      {activeTab === "requests" ? (
        <div className="animate-fade-in">
          {/* QR Code */}
          <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6 mb-6 text-center">
            <p className="text-xl font-bold text-gray-800 mb-2">סרקו את הקוד כדי לפתוח את דף בקשת העזרה</p>
            <div className="my-4 flex justify-center">
              <BusinessQRCode businessId={business.id} size="lg" />
            </div>
            <p className="text-base font-semibold text-gray-600 mt-3">הדפס את הקוד והדבק ליד הכניסה לעסק</p>
          </div>

          {/* Pending alert */}
          {pendingCount > 0 && (
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-5 mb-6 flex items-center justify-between gap-3 animate-pulse">
              <AlertTriangle size={32} className="text-red-600 shrink-0" />
              <p className="text-xl font-extrabold text-red-700 text-right flex-1">
                יש {pendingCount} בקשות עזרה חדשות הממתינות לסיוע!
              </p>
            </div>
          )}

          {/* Requests list */}
          <h3 className="text-xl font-bold text-gray-800 mb-4 text-right">בקשות עזרה פעילות (בזמן אמת)</h3>
          {requests.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-8 text-center">
              <Clock size={40} className="mx-auto text-gray-300 mb-3" />
              <p className="text-xl text-gray-400 font-semibold">אין בקשות סיוע כרגע</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {[...requests].reverse().map((req) => (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 text-right transition-all hover:shadow-lg"
                >
                  <div className="flex items-center justify-between mb-3 flex-row-reverse">
                    <StatusBadge status={req.status} />
                    <span className="text-base text-gray-500 font-medium">
                      {formatDate(req.created_at)} {formatTime(req.created_at)}
                    </span>
                  </div>
                  <p className="text-xl font-bold text-gray-800 mb-4">
                    {getRequestLabel(req.request_type)}
                  </p>
                  <div className="flex gap-3">
                    {req.status === "ממתין" && (
                      <button
                        onClick={() => updateStatus(req.id, "בטיפול")}
                        className="flex-1 py-3 rounded-xl bg-blue-600 text-white text-lg font-bold hover:bg-blue-700 transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-400"
                      >
                        ראיתי, יוצא לעזור
                      </button>
                    )}
                    {req.status === "בטיפול" && (
                      <button
                        onClick={() => updateStatus(req.id, "טופל")}
                        className="flex-1 py-3 rounded-xl bg-emerald-600 text-white text-lg font-bold hover:bg-emerald-700 transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400"
                      >
                        סמן כטופל
                      </button>
                    )}
                    {req.status === "טופל" && (
                      <div className="flex items-center gap-2 text-emerald-600 font-bold text-lg justify-end w-full">
                        <span>טופל בהצלחה</span>
                        <CheckCircle size={22} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="animate-fade-in flex flex-col gap-6">
          {/* Section 1: Response and Resolution Times */}
          <div>
            <h3 className="text-xl font-bold text-gray-800 mb-4 border-r-4 border-teal-600 pr-2">מדדי תגובה ושירות</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                  <Clock size={28} />
                </div>
                <div className="text-right flex-1">
                  <p className="text-sm font-bold text-gray-500 mb-1">זמן תגובה ממוצע כללי</p>
                  <p className="text-2xl font-extrabold text-blue-700">{formatDuration(avgResponseTimeOverall)}</p>
                  <div className="text-xs text-gray-400 font-semibold mt-1">
                    היום: {formatDuration(avgResponseTimeToday)} | השבוע: {formatDuration(avgResponseTimeWeek)}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600 shrink-0">
                  <Accessibility size={28} />
                </div>
                <div className="text-right flex-1">
                  <p className="text-sm font-bold text-gray-500 mb-1">זמן טיפול ממוצע</p>
                  <p className="text-2xl font-extrabold text-teal-700">{formatDuration(avgResolutionTimeOverall)}</p>
                  <div className="text-xs text-gray-400 font-semibold mt-1">
                    מרגע קבלת הבקשה ועד לסיום הטיפול
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Customer Satisfaction (Likes) */}
          <div>
            <h3 className="text-xl font-bold text-gray-800 mb-4 border-r-4 border-teal-600 pr-2">שביעות רצון ופידבק</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                  <ThumbsUp size={28} />
                </div>
                <div className="text-right flex-1">
                  <p className="text-sm font-bold text-gray-500 mb-1">סה&quot;כ פרגונים (לייקים)</p>
                  <p className="text-3xl font-extrabold text-emerald-700">{totalLikesCount}</p>
                  <div className="text-xs text-gray-400 font-semibold mt-1">
                    השבוע: {likesThisWeek} | החודש: {likesThisMonth}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
                  <Heart size={28} className="fill-amber-100" />
                </div>
                <div className="text-right flex-1">
                  <p className="text-sm font-bold text-gray-500 mb-1">מדד שביעות רצון</p>
                  <p className="text-3xl font-extrabold text-amber-600">{satisfactionRate}%</p>
                  <div className="text-xs text-gray-400 font-semibold mt-1">
                    מתוך {completedCount} בקשות שטופלו בהצלחה
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Requests Volume Overview */}
          <div>
            <h3 className="text-xl font-bold text-gray-800 mb-4 border-r-4 border-teal-600 pr-2">נפח פעילות</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-gray-150 shadow-sm text-center">
                <p className="text-sm font-bold text-gray-500 mb-2">בקשות שטופלו</p>
                <p className="text-3xl font-extrabold text-teal-700">{completedCount}</p>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-gray-150 shadow-sm text-center">
                <p className="text-sm font-bold text-gray-500 mb-2">בקשות פתוחות</p>
                <p className="text-3xl font-extrabold text-blue-600">{activeRequestsCount}</p>
                <p className="text-xs text-gray-400 font-semibold mt-1">ממתין: {pendingRequestsCount}</p>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-gray-150 shadow-sm text-center">
                <p className="text-sm font-bold text-gray-500 mb-2">אחוז בקשות שטופלו</p>
                <p className="text-3xl font-extrabold text-gray-700">{completionRate}%</p>
                <p className="text-xs text-gray-400 font-semibold mt-1">מתוך {totalRequests} בקשות בסה&quot;כ</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



// ─── Login / Registration Component ───────────────────────────────
function LoginPage({
  onNavigate,
  redirectPage,
  refreshProfile,
}: {
  onNavigate: (p: Page) => void;
  redirectPage?: Page;
  refreshProfile: (userId: string, sessionUser?: any) => Promise<any>;
}) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role] = useState("store_admin");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        // Auth Sign Up with metadata
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              full_name: `${firstName.trim()} ${lastName.trim()}`,
            }
          }
        });
        if (signUpErr) throw signUpErr;

        if (data.user) {
          // Write Profile role and full name defensively
          try {
            const { error: profileErr } = await supabase.from("profiles").insert({
              id: data.user.id,
              email: email,
              role: role,
              full_name: `${firstName.trim()} ${lastName.trim()}`,
            });
            if (profileErr) {
              console.warn("Immediate profile insertion failed (expected if email confirmation is enabled):", profileErr.message);
            }
          } catch (insertErr) {
            console.warn("Error inserting profile row immediately:", insertErr);
          }

          // Fetch profile into App state immediately
          await refreshProfile(data.user.id, data.user);
        }

        // Check if user is automatically logged in (confirm email is disabled)
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          alert("נרשמת והתחברת בהצלחה!");
          if (redirectPage) {
            onNavigate(redirectPage);
          } else {
            onNavigate({ kind: "home" });
          }
        } else {
          alert("נרשמת בהצלחה! אמת את המייל שלך והתחבר.");
          setIsSignUp(false);
        }
      } else {
        // Auth Sign In
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;

        // Redirect to intended page or home
        if (redirectPage) {
          onNavigate(redirectPage);
        } else {
          onNavigate({ kind: "home" });
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "אירעה שגיאה. אנא נסה שנית.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetSent(false);

    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (resetErr) throw resetErr;
      setResetSent(true);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "שגיאה בשליחת קישור לאיפוס סיסמה. אנא נסה שנית.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-6 pt-12 pb-4 max-w-md mx-auto text-right">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <h2 className="text-3xl font-extrabold text-gray-900 mb-6 text-center">
          {isForgotPassword ? "איפוס סיסמה" : isSignUp ? "יצירת חשבון חדש" : "כניסה למערכת"}
        </h2>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 mb-5 text-red-800 text-sm font-bold">
            {error}
          </div>
        )}

        {isForgotPassword ? (
          <>
            {resetSent ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-6 rounded-2xl text-center mb-6 font-semibold">
                קישור לאיפוס סיסמה נשלח לכתובת האימייל שלך.
                <br />
                אנא בדוק את תיבת הדואר הנכנס.
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                <div>
                  <label className="block text-base font-semibold text-gray-700 mb-1">
                    כתובת אימייל לאיפוס סיסמה
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full py-3 px-4 pl-10 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-left font-medium"
                      dir="ltr"
                      placeholder="name@example.com"
                    />
                    <Mail className="absolute left-3.5 top-3.5 text-gray-400" size={20} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 mt-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 text-white text-xl font-bold shadow-lg hover:from-teal-700 hover:to-teal-600 transition-all focus:outline-none disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Clock className="animate-spin" size={22} />
                  ) : (
                    "שלח קישור לאיפוס סיסמה"
                  )}
                </button>
              </form>
            )}

            <div className="mt-6 text-center border-t border-gray-100 pt-5">
              <button
                onClick={() => {
                  setIsForgotPassword(false);
                  setError(null);
                  setResetSent(false);
                }}
                className="text-teal-600 hover:text-teal-700 font-bold transition-all text-base"
              >
                חזרה למסך התחברות
              </button>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {isSignUp && (
                <div className="grid grid-cols-2 gap-4 text-right">
                  <div>
                    <label className="block text-base font-semibold text-gray-700 mb-1">
                      שם פרטי
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required={isSignUp}
                      className="w-full py-3 px-4 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-right font-medium"
                      placeholder="ישראל"
                    />
                  </div>
                  <div>
                    <label className="block text-base font-semibold text-gray-700 mb-1">
                      שם משפחה
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required={isSignUp}
                      className="w-full py-3 px-4 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-right font-medium"
                      placeholder="ישראלי"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-base font-semibold text-gray-700 mb-1">
                  כתובת אימייל
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full py-3 px-4 pl-10 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-left font-medium"
                    dir="ltr"
                    placeholder="name@example.com"
                  />
                  <Mail className="absolute left-3.5 top-3.5 text-gray-400" size={20} />
                </div>
              </div>

              <div>
                <label className="block text-base font-semibold text-gray-700 mb-1">
                  סיסמה (לפחות 6 תווים)
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full py-3 px-4 pl-10 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-left"
                    dir="ltr"
                    placeholder="••••••••"
                  />
                  <Lock className="absolute left-3.5 top-3.5 text-gray-400" size={20} />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 mt-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 text-white text-xl font-bold shadow-lg hover:from-teal-700 hover:to-teal-600 transition-all focus:outline-none disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Clock className="animate-spin" size={22} />
                ) : (
                  isSignUp ? "הירשם והמשך" : "התחבר"
                )}
              </button>
            </form>

            <div className="mt-6 text-center border-t border-gray-100 pt-5 flex flex-col items-center gap-3">
              <button
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError(null);
                }}
                className="text-teal-600 hover:text-teal-700 font-bold transition-all text-base"
              >
                {isSignUp ? "כבר יש לך חשבון? להתחברות" : "אין לך חשבון? להרשמה"}
              </button>

              {!isSignUp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(true);
                    setError(null);
                    setResetSent(false);
                  }}
                  className="text-teal-600 hover:text-teal-700 font-bold transition-all text-base"
                >
                  שכחתי סיסמה?
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────
function App() {
  const [currentPage, setCurrentPage] = useState<Page>(() => {
    const path = window.location.pathname;
    if (path.startsWith("/store/")) {
      return { kind: "visitor", businessId: path.replace("/store/", "") };
    }
    if (path.startsWith("/dashboard/")) {
      return { kind: "dashboard", businessId: path.replace("/dashboard/", "") };
    }
    if (path === "/admin") {
      return { kind: "admin" };
    }
    return { kind: "home" };
  });

  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  // Password reset states
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setResetError("הסיסמה חייבת להכיל לפחות 6 תווים");
      return;
    }
    setResetLoading(true);
    setResetError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      alert("הסיסמה עודכנה בהצלחה!");
      setShowResetPasswordModal(false);
      setNewPassword("");
    } catch (err: any) {
      console.error(err);
      setResetError(err.message || "שגיאה בעדכון הסיסמה");
    } finally {
      setResetLoading(false);
    }
  };

  const fetchProfile = async (userId: string, sessionUser?: any) => {
    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Timeout")), 15000)
      );

      const fetchPromise = supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      const res = await Promise.race([fetchPromise, timeoutPromise]) as any;
      if (res && res.data) {
        const data = res.data;
        if (data.status === "banned" || data.status === "deleted") {
          alert(data.status === "banned" ? "חשבון זה חסום על ידי מנהל המערכת." : "חשבון זה הוסר מהמערכת.");
          await supabase.auth.signOut();
          setProfile(null);
          setSession(null);
          return null;
        }
        setProfile(data);
        return data;
      }

      // Check if profile does not exist (PGRST116)
      if (res && res.error && res.error.code === "PGRST116" && sessionUser) {
        console.log("Profile not found. Automatically creating profile for user:", userId);
        const meta = sessionUser.user_metadata;
        const fullName = meta?.full_name || (meta?.first_name ? `${meta.first_name || ""} ${meta.last_name || ""}`.trim() : null);
        const email = sessionUser.email;
        const fallbackName = fullName || email?.split('@')[0] || "משתמש חדש";

        const { data: newProfile, error: insertErr } = await supabase
          .from("profiles")
          .insert({
            id: userId,
            email: email,
            role: "store_admin",
            full_name: fallbackName,
            status: "active"
          })
          .select()
          .single();

        if (insertErr) {
          console.error("Failed to automatically create profile:", insertErr);
        } else if (newProfile) {
          setProfile(newProfile);
          return newProfile;
        }
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
    return null;
  };

  useEffect(() => {
    const initAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        setSession(session);
        if (session?.user) {
          setProfileLoading(true);
          fetchProfile(session.user.id, session.user).finally(() => setProfileLoading(false));
        }
      } catch (err) {
        console.error("Session error:", err);
      } finally {
        setAuthLoading(false);
      }
    };
    initAuth();

    // Listen to changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      try {
        setSession(session);
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          if (session?.user) {
            setProfileLoading(true);
            fetchProfile(session.user.id, session.user).finally(() => setProfileLoading(false));
          }
        } else if (event === "SIGNED_OUT") {
          setProfile(null);
          setProfileLoading(false);
        } else if (event === "PASSWORD_RECOVERY") {
          setShowResetPasswordModal(true);
        }
      } catch (err) {
        console.error("Auth state change error:", err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.startsWith("/store/")) {
        setCurrentPage({ kind: "visitor", businessId: path.replace("/store/", "") });
      } else if (path.startsWith("/dashboard/")) {
        setCurrentPage({ kind: "dashboard", businessId: path.replace("/dashboard/", "") });
      } else if (path === "/admin") {
        setCurrentPage({ kind: "admin" });
      } else {
        setCurrentPage({ kind: "home" });
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (page: Page) => {
    setCurrentPage(page);
    let path = "/";
    if (page.kind === "visitor") path = `/store/${page.businessId}`;
    else if (page.kind === "dashboard") path = `/dashboard/${page.businessId}`;
    else if (page.kind === "admin") path = `/admin`;
    else if (page.kind === "login") path = `/login`;
    window.history.pushState({}, "", path);
  };

  const renderPage = () => {
    if (authLoading) {
      return (
        <div className="flex flex-col items-center justify-center py-20">
          <Clock size={40} className="animate-spin text-teal-600" />
          <p className="mt-4 text-lg font-bold text-gray-600">טוען נתונים...</p>
        </div>
      );
    }

    switch (currentPage.kind) {
      case "home":
        if (!session) {
          return <LoginPage onNavigate={navigate} refreshProfile={fetchProfile} />;
        }
        return (
          <HomePage
            session={session}
            profile={profile}
            onNavigate={navigate}
          />
        );
      case "visitor":
        return <VisitorPage businessId={currentPage.businessId} />;
      case "dashboard":
        if (!session) {
          return <LoginPage onNavigate={navigate} redirectPage={currentPage} refreshProfile={fetchProfile} />;
        }
        return (
          <DashboardPage
            businessId={currentPage.businessId}
            session={session}
            profile={profile}
            profileLoading={profileLoading}
          />
        );
      case "admin":
        if (!session) {
          return <LoginPage onNavigate={navigate} redirectPage={currentPage} refreshProfile={fetchProfile} />;
        }
        return (
          <HomePage
            session={session}
            profile={profile}
            onNavigate={navigate}
            initialShowAdd={true}
          />
        );
      case "login":
        return (
          <LoginPage
            onNavigate={navigate}
            redirectPage={currentPage.redirect}
            refreshProfile={fetchProfile}
          />
        );
    }
  };

  const headerTitle = () => {
    switch (currentPage.kind) {
      case "visitor":
        return "מבקר";
      case "dashboard":
        return "לוח ניהול";
      case "admin":
        return "אזור ניהול";
      default:
        return "AccessBell";
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 text-gray-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-gray-200 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center justify-between px-5 py-3 flex-row-reverse">
          <button
            onClick={() => navigate({ kind: "home" })}
            className="flex items-center gap-2 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-400 rounded-xl p-1 flex-row-reverse"
            aria-label="חזרה לדף הבית"
          >
            <Bell size={28} className="text-teal-600" />
            <span className="text-xl font-extrabold text-teal-700">AccessBell</span>
          </button>

          <div className="flex items-center gap-3 flex-row-reverse">
            <span className="text-base font-semibold text-gray-500 hidden sm:block">{headerTitle()}</span>

            {session ? (
              <div className="flex items-center gap-2 flex-row-reverse">
                <span className="text-xs bg-teal-50 border border-teal-200 text-teal-700 px-2.5 py-1 rounded-full font-bold">
                  {profile?.role === "super_admin" ? "מנהל על" : "מנהל עסק"}
                </span>
                <button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    navigate({ kind: "home" });
                  }}
                  className="text-gray-500 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-xl transition-all"
                  title="התנתק"
                >
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate({ kind: "admin" })}
                className="flex items-center gap-1 text-sm font-bold text-gray-500 hover:text-teal-600 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-400 rounded-xl px-2 py-1 flex-row-reverse"
              >
                <Lock size={16} />
                <span className="hidden sm:inline">כניסת מנהלים</span>
              </button>
            )}

            {currentPage.kind !== "home" && (
              <button
                onClick={() => navigate({ kind: "home" })}
                className="flex items-center gap-1 text-lg font-semibold text-gray-500 hover:text-teal-600 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-400 rounded-xl px-2 py-1 flex-row-reverse"
                aria-label="חזרה"
              >
                <ChevronLeft size={22} />
                <span>חזרה</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className={`mx-auto pb-28 ${currentPage.kind === "visitor" ? "max-w-2xl" : "max-w-4xl px-4 sm:px-6"}`}>
        {renderPage()}
      </main>

      {/* Bottom navigation */}
      {currentPage.kind !== "visitor" && session && (
        <NavBar page={currentPage} session={session} onNavigate={navigate} />
      )}

      {/* Password Reset Modal */}
      {showResetPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-gray-100 text-right animate-fade-in">
            <h3 className="text-2xl font-extrabold text-gray-800 mb-4 text-center">עדכון סיסמה חדשה</h3>

            {resetError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 mb-4 text-red-800 text-sm font-bold">
                {resetError}
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-4">
              <div>
                <label className="block text-base font-semibold text-gray-700 mb-1">סיסמה חדשה (לפחות 6 תווים)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full py-3 px-4 rounded-xl border-2 border-gray-200 text-lg focus:border-teal-500 focus:outline-none transition-all text-left font-medium"
                  dir="ltr"
                />
              </div>

              <div className="flex gap-3 justify-end mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetPasswordModal(false);
                    setNewPassword("");
                  }}
                  className="px-5 py-3 rounded-2xl bg-gray-100 text-gray-600 font-extrabold hover:bg-gray-200 transition-all text-sm active:scale-95"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-6 py-3 rounded-2xl bg-teal-600 text-white font-extrabold hover:bg-teal-700 transition-all text-sm shadow-md active:scale-95 disabled:opacity-50"
                >
                  {resetLoading ? "מעדכן..." : "שמור סיסמה חדשה"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
