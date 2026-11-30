"use client";

import {
  Banknote,
  CalendarDays,
  CalendarIcon,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  Clock,
  DoorOpen,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  LayoutGrid,
  Lock,
  MapPin,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
  UserPlus,
  XIcon,
  Download,
  Trophy,
} from "lucide-react";
import { downloadBlob } from "@/lib/downloadFile";
import Link from "next/link";
import { notFound, useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { currencyFormatter, formatEventDate, type AdminEvent } from "../../data";
import RequiredActionsManager from "@/components/admin/RequiredActionsManager";
import AddParticipantModal from "@/components/admin/AddParticipantModal";
import RegistrationFormEditor from "@/components/admin/RegistrationFormEditor";
import RegistrationFormPreviewModal from "@/components/admin/RegistrationFormPreviewModal";
import { CheckInStatusPill } from "@/components/check-in/CheckInStatusPill";
import api from "@/lib/axios";
import { CHECK_IN_LEADER_ROLE } from "@/lib/checkIn";
import type { CheckInStatus } from "@/lib/checkInStatus";
import {
  REGISTRATION_AUDIENCE_LABELS,
  type EventRegistrationAudience,
} from "@/lib/eventAudience";
import {
  defaultRegistrationRequirements,
  type AdditionalQuestion,
  type RegistrationRequirements,
} from "@/lib/registrationForm";
import {
  leaderRoleLabel,
  type LeaderRoleOption,
} from "@/lib/leaderRoles";
import { useLeaderRoles } from "@/lib/useLeaderRoles";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  dateKeyFromPicker,
  endOfUaeDay,
  formatUaeDate,
  pickerDateFromUae,
} from "@/lib/uaeDate";

type ScheduleItem = {
  item: string;
  description: string;
  startTime: string;
  endTime: string;
  location: string;
};

type Participant = {
  id: string;
  profileId: string;
  name: string;
  phone: string;
  gender: string;
  age: number | null;
  role: string;
  church: string;
  paid: boolean;
  earlyBird: boolean;
  checkInStatus: CheckInStatus;
  paymentMethod: string;
  shirtSize: string;
  roommate: string;
  additionalAnswers: { id: string; label: string; value: string }[];
  swimming: boolean;
  selfPay: boolean;
  medications: string[];
  allergies: string[];
  spouse: string;
  mediaConsent: boolean;
  swimmingPermission: boolean;
  emergencyName: string;
  emergencyPhone: string;
  notes: string;
  primaryLeaderRole: string;
  secondaryLeaderRoles: string[];
  safeguardingDoc: string;
  parentVerified: boolean;
  ageCategory: string | null;
  parentOneName: string;
  parentOneEmail: string;
  parentOnePhone: string;
  group: string;
  room: string;
  hiddenInGroup: boolean;
};

type ParticipantFilter = "all" | "leaders" | "students";
type PaidFilter = "all" | "paid" | "unpaid";
type EarlyBirdFilter = "all" | "earlyBird" | "regular";
type ParticipantSort = "name" | "age";

function isLeaderParticipant(p: Participant): boolean {
  return (
    p.role === "LEADER" ||
    Boolean(p.primaryLeaderRole) ||
    p.secondaryLeaderRoles.length > 0
  );
}

function isCheckInStaff(p: Participant): boolean {
  return (
    p.primaryLeaderRole === CHECK_IN_LEADER_ROLE ||
    p.secondaryLeaderRoles.includes(CHECK_IN_LEADER_ROLE)
  );
}

export default function AdminEventPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const { roleInfo, primaryRoles, secondaryRoles } = useLeaderRoles();
  const [eventInfo, setEventInfo] = useState<AdminEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(0);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBrief, setEditBrief] = useState("");
  const [editStartDate, setEditStartDate] = useState<Date | null>(null);
  const [editEndDate, setEditEndDate] = useState<Date | null>(null);
  const [editLocation, setEditLocation] = useState("");
  const [editPrice, setEditPrice] = useState(0);
  const [editMinimumAge, setEditMinimumAge] = useState("");
  const [editRegistrationAudience, setEditRegistrationAudience] =
    useState<EventRegistrationAudience>("ALL");
  const [editMaxSignUps, setEditMaxSignUps] = useState(0);
  const [editAdditionalQuestions, setEditAdditionalQuestions] = useState<
    AdditionalQuestion[]
  >([]);
  const [editRequirements, setEditRequirements] = useState<RegistrationRequirements>({
    ...defaultRegistrationRequirements,
  });
  const [editEarlyBirdPrice, setEditEarlyBirdPrice] = useState("");
  const [editEarlyBirdDate, setEditEarlyBirdDate] = useState<Date | null>(null);
  const [editRegistrationCloseDate, setEditRegistrationCloseDate] =
    useState<Date | null>(null);
  const [editSchedule, setEditSchedule] = useState<ScheduleItem[][]>([[]]);
  const [saving, setSaving] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [earlyBirdOpen, setEarlyBirdOpen] = useState(false);
  const [closeDateOpen, setCloseDateOpen] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantFilter, setParticipantFilter] =
    useState<ParticipantFilter>("all");
  const [participantSearch, setParticipantSearch] = useState("");
  const [paidFilter, setPaidFilter] = useState<PaidFilter>("all");
  const [earlyBirdFilter, setEarlyBirdFilter] =
    useState<EarlyBirdFilter>("all");
  const [participantSort, setParticipantSort] =
    useState<ParticipantSort>("name");
  const [participantPage, setParticipantPage] = useState(1);
  const [participantsCollapsed, setParticipantsCollapsed] = useState(false);
  const [showActionForm, setShowActionForm] = useState(false);
  const [closing, setClosing] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPayConfirm, setShowPayConfirm] = useState(false);
  const [payTarget, setPayTarget] = useState<Participant | null>(null);
  const [payEarlyBird, setPayEarlyBird] = useState(false);
  const [payMethod, setPayMethod] = useState<"STRIPE" | "SELF">("SELF");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [approveTarget, setApproveTarget] = useState<Participant | null>(null);
  const [approvingParent, setApprovingParent] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Participant | null>(null);
  const [removingParticipant, setRemovingParticipant] = useState(false);
  const [downloadingAllRegs, setDownloadingAllRegs] = useState(false);
  const [showAddParticipant, setShowAddParticipant] = useState(false);
  const [showRegistrationPreview, setShowRegistrationPreview] = useState(false);

  async function refreshParticipantData() {
    const [participantsRes, eventRes] = await Promise.all([
      api.get(`/admin/events/${params.id}/participants`),
      api.get(`/admin/events/${params.id}`),
    ]);
    setParticipants(participantsRes.data.data || []);
    setEventInfo(eventRes.data.data);
  }

  const handleDownloadAllRegistrations = async () => {
    if (!eventInfo) return;
    setDownloadingAllRegs(true);
    try {
      await downloadBlob(
        `/admin/events/${params.id}/export/registrations`,
        `${eventInfo.name.replace(/[^a-z0-9]+/gi, "-")}-registrations.xlsx`
      );
      toast.success("Registrations exported");
    } catch {
      toast.error("Could not download registrations");
    } finally {
      setDownloadingAllRegs(false);
    }
  };

  useEffect(() => {
    api.get(`/admin/events/${params.id}`)
      .then((res) => setEventInfo(res.data.data))
      .catch(() => setEventInfo(null))
      .finally(() => setLoading(false));

    setParticipantsLoading(true);
    api.get(`/admin/events/${params.id}/participants`)
      .then((res) => setParticipants(res.data.data || []))
      .catch(() => {})
      .finally(() => setParticipantsLoading(false));
  }, [params.id]);

  const filteredParticipants = participants
    .filter((p) => {
      if (participantFilter !== "all") {
        const leader = isLeaderParticipant(p);
        if (participantFilter === "leaders" ? !leader : leader) return false;
      }
      if (
        participantSearch.trim() &&
        !p.name.toLowerCase().includes(participantSearch.trim().toLowerCase())
      ) {
        return false;
      }
      if (paidFilter === "paid" && !p.paid) return false;
      if (paidFilter === "unpaid" && p.paid) return false;
      if (earlyBirdFilter === "earlyBird" && !p.earlyBird) return false;
      if (earlyBirdFilter === "regular" && p.earlyBird) return false;
      return true;
    })
    .sort((a, b) => {
      if (participantSort === "name") return a.name.localeCompare(b.name);
      if (a.age == null && b.age == null) return 0;
      if (a.age == null) return 1;
      if (b.age == null) return -1;
      return a.age - b.age;
    });

  const PARTICIPANT_PAGE_SIZE = 20;
  const totalParticipantPages = Math.max(
    1,
    Math.ceil(filteredParticipants.length / PARTICIPANT_PAGE_SIZE)
  );
  const safeParticipantPage = Math.min(participantPage, totalParticipantPages);
  const pagedParticipants = filteredParticipants.slice(
    (safeParticipantPage - 1) * PARTICIPANT_PAGE_SIZE,
    safeParticipantPage * PARTICIPANT_PAGE_SIZE
  );

  // Reset to the first page whenever the list itself changes (render-time
  // adjustment, so no effect is needed).
  const [prevParticipantSig, setPrevParticipantSig] = useState("");
  const participantSig = JSON.stringify([
    participantFilter,
    participantSearch,
    paidFilter,
    earlyBirdFilter,
    participantSort,
    participants.length,
  ]);
  if (participantSig !== prevParticipantSig) {
    setPrevParticipantSig(participantSig);
    setParticipantPage(1);
  }

  function handleAddRequiredAction() {
    setShowActionForm(true);
    requestAnimationFrame(() => {
      document
        .getElementById("required-actions-manager")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function participantDocUrl(p: Participant) {
    const base = api.defaults.baseURL?.replace(/\/$/, "") ?? "";
    return `${base}/admin/events/${params.id}/participants/${p.id}/document`;
  }

  async function handleCloseEvent() {
    if (!eventInfo) return;
    setClosing(true);
    try {
      await api.patch(`/admin/events/${params.id}`, { eventStatus: "CLOSED" });
      setEventInfo({ ...eventInfo, status: "closed" });
      toast.success("Event closed");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Could not close event");
    } finally {
      setClosing(false);
      setShowCloseConfirm(false);
    }
  }

  async function handleReopenEvent() {
    if (!eventInfo) return;
    if (
      eventInfo.registrationCloseDate &&
      new Date(eventInfo.registrationCloseDate) <= new Date()
    ) {
      toast.error(
        "Set a new registration close date in the event details before reopening."
      );
      return;
    }
    setClosing(true);
    try {
      await api.patch(`/admin/events/${params.id}`, { eventStatus: "OPEN" });
      setEventInfo({ ...eventInfo, status: "active" });
      toast.success("Event reopened");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Could not reopen event");
    } finally {
      setClosing(false);
    }
  }

  async function handleDeleteEvent() {
    setDeleting(true);
    try {
      await api.delete(`/admin/events/${params.id}`);
      toast.success("Event deleted");
      router.push("/admin/events");
    } catch (err) {
      const message = (
        err as { response?: { data?: { message?: string } } }
      ).response?.data?.message;
      toast.error(message || "Could not delete event");
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  }

  async function handleMarkPaid() {
    if (!payTarget || !eventInfo) return;
    setMarkingPaid(true);
    try {
      await api.patch(`/admin/events/${params.id}/registrations/${payTarget.id}/pay`, {
        earlyBird: payEarlyBird,
        paymentMethod: payMethod,
      });
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === payTarget.id
            ? { ...p, paid: true, earlyBird: payEarlyBird, paymentMethod: payMethod }
            : p
        )
      );
      setEventInfo({
        ...eventInfo,
        paidSignUps: eventInfo.paidSignUps + 1,
        unpaidSignUps: eventInfo.unpaidSignUps - 1,
        revenue:
          eventInfo.revenue +
          (payEarlyBird && eventInfo.earlyBirdPrice
            ? eventInfo.earlyBirdPrice
            : eventInfo.price),
        revenueStripe:
          eventInfo.revenueStripe +
          (payMethod === "STRIPE"
            ? payEarlyBird && eventInfo.earlyBirdPrice
              ? eventInfo.earlyBirdPrice
              : eventInfo.price
            : 0),
        revenueSelf:
          eventInfo.revenueSelf +
          (payMethod === "SELF"
            ? payEarlyBird && eventInfo.earlyBirdPrice
              ? eventInfo.earlyBirdPrice
              : eventInfo.price
            : 0),
      });
      toast.success(`${payTarget.name} marked as paid`);
    } catch {
      toast.error("Could not mark as paid");
    } finally {
      setMarkingPaid(false);
      setShowPayConfirm(false);
      setPayTarget(null);
    }
  }

  async function handleApproveParent() {
    if (!approveTarget) return;
    setApprovingParent(true);
    try {
      await api.patch(
        `/admin/events/${params.id}/registrations/${approveTarget.id}/parent-approve`
      );
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === approveTarget.id ? { ...p, parentVerified: true } : p
        )
      );
      toast.success(`${approveTarget.name} marked as parent-approved`);
    } catch {
      toast.error("Could not mark as parent-approved");
    } finally {
      setApprovingParent(false);
      setShowApproveConfirm(false);
      setApproveTarget(null);
    }
  }

  async function handleRemoveParticipant() {
    if (!removeTarget) return;
    setRemovingParticipant(true);
    try {
      await api.delete(
        `/admin/events/${params.id}/participants/${removeTarget.id}`
      );
      setParticipants((prev) => prev.filter((p) => p.id !== removeTarget.id));
      setEventInfo((prev) =>
        prev
          ? {
              ...prev,
              signUps: Math.max(0, prev.signUps - 1),
              unpaidSignUps: Math.max(0, prev.unpaidSignUps - 1),
            }
          : prev
      );
      toast.success(`${removeTarget.name} removed from the event`);
    } catch (err) {
      const message = (
        err as { response?: { data?: { message?: string } } }
      ).response?.data?.message;
      toast.error(message || "Could not remove participant");
    } finally {
      setRemovingParticipant(false);
      setShowRemoveConfirm(false);
      setRemoveTarget(null);
    }
  }

  async function handleToggleEarlyBird(p: Participant) {
    const next = !p.earlyBird;
    try {
      await api.patch(`/admin/events/${params.id}/participants/${p.id}`, {
        earlyBird: next,
      });
      setParticipants((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, earlyBird: next } : x))
      );
      setEventInfo((prev) => {
        if (!prev || prev.earlyBirdPrice == null) return prev;
        const delta = next
          ? prev.earlyBirdPrice - prev.price
          : prev.price - prev.earlyBirdPrice;
        return {
          ...prev,
          revenue: prev.revenue + delta,
          revenueStripe:
            prev.revenueStripe + (p.paymentMethod === "STRIPE" ? delta : 0),
          revenueSelf:
            prev.revenueSelf + (p.paymentMethod === "SELF" ? delta : 0),
        };
      });
      toast.success(
        `${p.name} marked as ${next ? "early bird" : "regular"}`
      );
    } catch {
      toast.error("Could not update early bird status");
    }
  }

  function startEditing() {
    if (!eventInfo) return;
    setEditName(eventInfo.name);
    setEditBrief(eventInfo.brief);
    setEditStartDate(new Date(eventInfo.startDate));
    setEditEndDate(new Date(eventInfo.endDate));
    setEditLocation(eventInfo.location);
    setEditPrice(eventInfo.price);
    setEditMinimumAge(
      eventInfo.minimumAge != null ? String(eventInfo.minimumAge) : "",
    );
    setEditRegistrationAudience(eventInfo.registrationAudience ?? "ALL");
    setEditMaxSignUps(eventInfo.capacity);
    setEditAdditionalQuestions(eventInfo.additionalQuestions ?? []);
    setEditRequirements({
      requireSafeguardingDoc: eventInfo.requireSafeguardingDoc,
      requirePrimaryLeaderRole: eventInfo.requirePrimaryLeaderRole,
      requireSecondaryLeaderRoles: eventInfo.requireSecondaryLeaderRoles,
      requireSwimmingPermission: eventInfo.requireSwimmingPermission,
      requireShirtSize: eventInfo.requireShirtSize,
      requireMediaConsent: eventInfo.requireMediaConsent,
      requireNotes: eventInfo.requireNotes,
      requireRoommate: eventInfo.requireRoommate,
    });
    setEditEarlyBirdPrice(
      eventInfo.earlyBirdPrice != null ? String(eventInfo.earlyBirdPrice) : ""
    );
    setEditEarlyBirdDate(
      eventInfo.earlyBirdDate ? pickerDateFromUae(eventInfo.earlyBirdDate) : null
    );
    setEditRegistrationCloseDate(
      eventInfo.registrationCloseDate
        ? pickerDateFromUae(eventInfo.registrationCloseDate)
        : null
    );
    setEditSchedule(
      eventInfo.schedule.length > 0
        ? eventInfo.schedule.map((day) =>
            day.map((item) => ({
              item: item.item,
              description: item.description,
              startTime: item.startTime,
              endTime: item.endTime,
              location: item.location,
            }))
          )
        : [[]]
    );
    setSelectedDay(0);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function addDay() {
    setEditSchedule([...editSchedule, []]);
  }

  function removeDay(dayIdx: number) {
    setEditSchedule(editSchedule.filter((_, i) => i !== dayIdx));
    if (selectedDay >= editSchedule.length - 1) {
      setSelectedDay(Math.max(0, editSchedule.length - 2));
    }
  }

  function addItem(dayIdx: number) {
    const next = [...editSchedule];
    next[dayIdx] = [
      ...next[dayIdx],
      { item: "", description: "", startTime: "", endTime: "", location: "" },
    ];
    setEditSchedule(next);
  }

  function removeItem(dayIdx: number, itemIdx: number) {
    const next = [...editSchedule];
    next[dayIdx] = next[dayIdx].filter((_, i) => i !== itemIdx);
    setEditSchedule(next);
  }

  function updateItem(
    dayIdx: number,
    itemIdx: number,
    field: keyof ScheduleItem,
    value: string,
  ) {
    const next = [...editSchedule];
    next[dayIdx] = [...next[dayIdx]];
    next[dayIdx][itemIdx] = { ...next[dayIdx][itemIdx], [field]: value };
    setEditSchedule(next);
  }

  async function saveEdits() {
    if (!eventInfo) return;
    if (!editStartDate || !editEndDate) {
      toast.error("Start and end dates are required");
      return;
    }
    if (editEndDate <= editStartDate) {
      toast.error("End date must be after start date");
      return;
    }
    if (
      eventInfo.status === "active" &&
      editRegistrationCloseDate &&
      dateKeyFromPicker(editRegistrationCloseDate) <
        dateKeyFromPicker(new Date())
    ) {
      toast.error(
        "Registration close date must be today or later while the event is open"
      );
      return;
    }
    const parsedMinimumAge = editMinimumAge === "" ? null : Number(editMinimumAge);
    if (
      parsedMinimumAge !== null &&
      (!Number.isInteger(parsedMinimumAge) ||
        parsedMinimumAge < 0 ||
        parsedMinimumAge > 120)
    ) {
      toast.error("Minimum age must be a whole number between 0 and 120");
      return;
    }
    setSaving(true);
    try {
      await api.patch(`/admin/events/${params.id}`, {
        name: editName,
        brief: editBrief,
        startDate: editStartDate.toISOString(),
        endDate: editEndDate.toISOString(),
        location: editLocation,
        price: editPrice,
        minimumAge: parsedMinimumAge,
        registrationAudience: editRegistrationAudience,
        maxSignUps: editMaxSignUps,
        earlyBirdPrice: editEarlyBirdPrice
          ? Number(editEarlyBirdPrice)
          : null,
        earlyBirdDate: editEarlyBirdDate
          ? dateKeyFromPicker(editEarlyBirdDate)
          : null,
        registrationCloseDate: editRegistrationCloseDate
          ? dateKeyFromPicker(editRegistrationCloseDate)
          : null,
        schedule: editSchedule,
        additionalQuestions: editAdditionalQuestions,
        ...editRequirements,
      });
      setEventInfo({
        ...eventInfo,
        name: editName,
        brief: editBrief,
        startDate: editStartDate.toISOString(),
        endDate: editEndDate.toISOString(),
        location: editLocation,
        price: editPrice,
        minimumAge: parsedMinimumAge,
        registrationAudience: editRegistrationAudience,
        capacity: editMaxSignUps,
        earlyBirdPrice: editEarlyBirdPrice
          ? Number(editEarlyBirdPrice)
          : null,
        earlyBirdDate: editEarlyBirdDate
          ? endOfUaeDay(dateKeyFromPicker(editEarlyBirdDate)).toISOString()
          : null,
        registrationCloseDate: editRegistrationCloseDate
          ? dateKeyFromPicker(editRegistrationCloseDate)
          : null,
        schedule: editSchedule,
        additionalQuestions: editAdditionalQuestions,
        ...editRequirements,
      });
      try {
        await refreshParticipantData();
      } catch {
        // The save succeeded; a stale participant list is preferable to an
        // error message that suggests the save failed.
      }
      setEditing(false);
      toast.success("Event updated");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Could not update event");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4 sm:px-6">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!eventInfo) {
    notFound();
  }

  return (
    <div className="flex items-center justify-center p-4 sm:px-6">
      <div className="flex w-full max-w-6xl flex-col gap-4 rounded-lg border p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col items-start gap-2">
            <button
              className="flex cursor-pointer items-center"
              onClick={() => router.back()}
              type="button"
            >
              <ChevronLeft width={20} height={20} /> Back
            </button>
            {editing ? (
              <div className="flex flex-col gap-2 w-full">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Event name"
                  className="text-2xl font-bold"
                />
                <textarea
                  value={editBrief}
                  onChange={(e) => setEditBrief(e.target.value)}
                  placeholder="Brief description"
                  rows={3}
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none resize-none"
                />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold">{eventInfo.name}</h1>
                  <span
                    className={`rounded-lg px-4 py-2 text-center text-sm font-bold uppercase ${
                      eventInfo.status === "active"
                        ? "bg-green-800 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {eventInfo.status}
                  </span>
                </div>
                <p className="text-muted-foreground">{eventInfo.brief}</p>
              </>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {editing ? (
              <>
                <Button variant="outline" onClick={cancelEditing}>
                  <XIcon />
                  Cancel
                </Button>
                <Button onClick={saveEdits} disabled={saving}>
                  <Save />
                  {saving ? "Saving..." : "Save"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" asChild>
                  <Link href={`/admin/events/${params.id}/plan/groups`}>
                    <LayoutGrid /> Plan Groups
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/admin/events/${params.id}/plan/rooms`}>
                    <DoorOpen /> Plan Rooms
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/admin/events/${params.id}/plan/points`}>
                    <Trophy /> Plan Points
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/check-in/${params.id}`}>
                    <CheckCircle /> Check In
                  </Link>
                </Button>
                {eventInfo.status === "active" && (
                  <Button variant="destructive" onClick={() => setShowCloseConfirm(true)} disabled={closing}>
                    <Lock /> Close Event
                  </Button>
                )}
                {eventInfo.status === "closed" && (
                  <Button variant="outline" onClick={handleReopenEvent} disabled={closing}>
                    <Lock /> {closing ? "Reopening..." : "Reopen Event"}
                  </Button>
                )}
                {eventInfo.status === "closed" && eventInfo.signUps === 0 && (
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={deleting}
                  >
                    <Trash2 /> {deleting ? "Deleting..." : "Delete Event"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setShowRegistrationPreview(true)}
                >
                  <Eye />
                  Preview registration form
                </Button>
                <Button onClick={startEditing}>
                  <Edit3 />
                  Edit event
                </Button>
                <Button variant="outline" onClick={handleAddRequiredAction}>
                  <Plus />
                  Add required action
                </Button>
              </>
            )}
          </div>
        </div>

        <hr />

        <RegistrationFormEditor
          questions={editing ? editAdditionalQuestions : eventInfo.additionalQuestions ?? []}
          onQuestionsChange={setEditAdditionalQuestions}
          requirements={
            editing
              ? editRequirements
              : {
                  requireSafeguardingDoc: eventInfo.requireSafeguardingDoc,
                  requirePrimaryLeaderRole: eventInfo.requirePrimaryLeaderRole,
                  requireSecondaryLeaderRoles: eventInfo.requireSecondaryLeaderRoles,
                  requireSwimmingPermission: eventInfo.requireSwimmingPermission,
                  requireShirtSize: eventInfo.requireShirtSize,
                  requireMediaConsent: eventInfo.requireMediaConsent,
                  requireNotes: eventInfo.requireNotes,
                  requireRoommate: eventInfo.requireRoommate,
                }
          }
          onRequirementsChange={setEditRequirements}
          disabled={!editing}
          lockAnswerShape={participantsLoading || participants.length > 0}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="order-2 col-span-1 flex flex-col gap-2 lg:order-1 lg:col-span-2 lg:overflow-y-scroll lg:h-125">
            <span className="font-bold">Schedule</span>
            {editing ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {editSchedule.length} day{editSchedule.length !== 1 ? "s" : ""}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={addDay}
                  >
                    <Plus width={14} height={14} /> Add Day
                  </Button>
                </div>
                {editSchedule.map((day, dayIdx) => (
                  <div
                    key={dayIdx}
                    className="flex flex-col gap-2 p-3 rounded-lg border"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">Day {dayIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeDay(dayIdx)}
                        className="cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <Trash2 width={14} height={14} />
                      </button>
                    </div>
                    {day.map((item, itemIdx) => (
                      <div
                        key={itemIdx}
                        className="flex flex-col gap-2 p-2 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">
                            Item {itemIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItem(dayIdx, itemIdx)}
                            className="cursor-pointer text-muted-foreground hover:text-foreground"
                          >
                            <Trash2 width={12} height={12} />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            value={item.item}
                            onChange={(e) =>
                              updateItem(dayIdx, itemIdx, "item", e.target.value)
                            }
                            placeholder="Item name"
                            className="text-sm"
                          />
                          <Input
                            value={item.description}
                            onChange={(e) =>
                              updateItem(dayIdx, itemIdx, "description", e.target.value)
                            }
                            placeholder="Description"
                            className="text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <Input
                            value={item.startTime}
                            onChange={(e) =>
                              updateItem(dayIdx, itemIdx, "startTime", e.target.value)
                            }
                            type="time"
                            className="text-sm"
                          />
                          <Input
                            value={item.endTime}
                            onChange={(e) =>
                              updateItem(dayIdx, itemIdx, "endTime", e.target.value)
                            }
                            type="time"
                            className="text-sm"
                          />
                          <Input
                            value={item.location}
                            onChange={(e) =>
                              updateItem(dayIdx, itemIdx, "location", e.target.value)
                            }
                            placeholder="Location"
                            className="text-sm"
                          />
                        </div>
                      </div>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => addItem(dayIdx)}
                    >
                      <Plus width={14} height={14} /> Add Item
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {eventInfo.schedule.map((day, idx) => (
                    <button
                      className={cn("w-fit cursor-pointer rounded-lg border px-4 py-2 transition-all font-bold", selectedDay === idx ? "bg-primary text-primary-foreground" : "")}
                      key={idx}
                      onClick={() => setSelectedDay(idx)}
                      type="button"
                    >
                      Day {idx + 1}
                    </button>
                  ))}
                </div>
                {eventInfo.schedule[selectedDay]?.map((item) => (
                  <div
                    className="flex flex-col justify-between gap-2 rounded-lg border p-4 md:flex-row"
                    key={`${item.item}-${item.startTime}`}
                  >
                    <div className="flex flex-col gap-2">
                      <span className="font-bold">{item.item}</span>
                      <span>{item.description}</span>
                    </div>
                    <div className="flex flex-col gap-2 md:flex-row">
                      <p className="flex w-full items-center gap-2 rounded-lg border p-4 uppercase md:w-fit">
                        <Clock width={16} height={16} />
                        {item.startTime} - {item.endTime}
                      </p>
                      <p className="flex w-full items-center gap-2 rounded-lg border p-4 md:w-fit">
                        <MapPin width={16} height={16} /> {item.location}
                      </p>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="order-1 col-span-1 flex h-fit flex-col gap-2 lg:order-2">
            {editing ? (
              <>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label>Start Date</Label>
                  <Popover open={startOpen} onOpenChange={setStartOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="cursor-pointer justify-start text-left font-normal"
                      >
                        <CalendarIcon width={14} height={14} />
                        {editStartDate ? editStartDate.toLocaleDateString() : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={editStartDate ?? undefined}
                        onSelect={(date) => {
                          setEditStartDate(date ?? null);
                          setStartOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label>End Date</Label>
                  <Popover open={endOpen} onOpenChange={setEndOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="cursor-pointer justify-start text-left font-normal"
                      >
                        <CalendarIcon width={14} height={14} />
                        {editEndDate ? editEndDate.toLocaleDateString() : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={editEndDate ?? undefined}
                        onSelect={(date) => {
                          setEditEndDate(date ?? null);
                          setEndOpen(false);
                        }}
                        disabled={(date) => editStartDate ? date < editStartDate : false}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label htmlFor="edit-location">Location</Label>
                  <Input
                    id="edit-location"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="Location"
                  />
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label htmlFor="edit-price">Price (AED)</Label>
                  <Input
                    id="edit-price"
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                  />
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label htmlFor="edit-minimum-age">
                    Minimum age (optional)
                  </Label>
                  <Input
                    id="edit-minimum-age"
                    type="number"
                    min={0}
                    max={120}
                    value={editMinimumAge}
                    onChange={(e) => setEditMinimumAge(e.target.value)}
                    placeholder="No minimum"
                  />
                  <p className="text-sm text-muted-foreground">
                    Checked against each participant&apos;s age on the event start date.
                  </p>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label>Who can register</Label>
                  <Select
                    value={editRegistrationAudience}
                    onValueChange={(value) =>
                      setEditRegistrationAudience(value as EventRegistrationAudience)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        Object.keys(
                          REGISTRATION_AUDIENCE_LABELS
                        ) as EventRegistrationAudience[]
                      ).map((audience) => (
                        <SelectItem key={audience} value={audience}>
                          {REGISTRATION_AUDIENCE_LABELS[audience]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    Users outside this audience will not see the event or be able to register.
                  </p>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label htmlFor="edit-early-bird-price">
                    Early Bird Price (AED)
                  </Label>
                  <Input
                    id="edit-early-bird-price"
                    type="number"
                    min={0}
                    value={editEarlyBirdPrice}
                    onChange={(e) => setEditEarlyBirdPrice(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label>Early Bird Deadline</Label>
                  <Popover
                    open={earlyBirdOpen}
                    onOpenChange={setEarlyBirdOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="cursor-pointer justify-start text-left font-normal"
                      >
                        <CalendarIcon width={14} height={14} />
                        {editEarlyBirdDate
                          ? editEarlyBirdDate.toLocaleDateString()
                          : "Pick a date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={editEarlyBirdDate ?? undefined}
                        onSelect={(date) => {
                          setEditEarlyBirdDate(date ?? null);
                          setEarlyBirdOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label>Registration Close Date</Label>
                  <Popover
                    open={closeDateOpen}
                    onOpenChange={setCloseDateOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="cursor-pointer justify-start text-left font-normal"
                      >
                        <CalendarIcon width={14} height={14} />
                        {editRegistrationCloseDate
                          ? editRegistrationCloseDate.toLocaleDateString()
                          : "Not set"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={editRegistrationCloseDate ?? undefined}
                        onSelect={(date) => {
                          setEditRegistrationCloseDate(date ?? null);
                          setCloseDateOpen(false);
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  <p className="text-sm text-muted-foreground">
                    Registration and payments close at 11:59 PM UAE time on this
                    date. Leave unset only for legacy events.
                  </p>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border p-4">
                  <Label htmlFor="edit-max-signups">Max Sign Ups</Label>
                  <Input
                    id="edit-max-signups"
                    type="number"
                    min={0}
                    value={editMaxSignUps}
                    onChange={(e) => setEditMaxSignUps(Number(e.target.value))}
                  />
                </div>
              </>
            ) : (
              <>
                <InfoBlock
                  icon={<CalendarDays width={20} height={20} />}
                  label="Date"
                  value={formatEventDate(eventInfo.startDate, eventInfo.endDate)}
                />
                <InfoBlock
                  icon={<MapPin width={20} height={20} />}
                  label="Location"
                  value={eventInfo.location}
                />
                <InfoBlock
                  icon={<Users width={20} height={20} />}
                  label="Sign ups"
                  value={`${eventInfo.paidSignUps} / ${eventInfo.capacity}`}
                />
                <InfoBlock
                  icon={<Users width={20} height={20} />}
                  label="Unpaid Registrants"
                  value={`${eventInfo.unpaidSignUps}`}
                />
                <InfoBlock
                  icon={<Banknote width={20} height={20} />}
                  label="Price"
                  value={currencyFormatter.format(eventInfo.price)}
                />
                <InfoBlock
                  icon={<Users width={20} height={20} />}
                  label="Minimum age"
                  value={
                    eventInfo.minimumAge != null
                      ? `${eventInfo.minimumAge} at event date`
                      : "None"
                  }
                />
                <InfoBlock
                  icon={<Users width={20} height={20} />}
                  label="Who can register"
                  value={
                    REGISTRATION_AUDIENCE_LABELS[
                      eventInfo.registrationAudience ?? "ALL"
                    ]
                  }
                />
                {eventInfo.earlyBirdPrice != null && (
                  <InfoBlock
                    icon={<Banknote width={20} height={20} />}
                    label="Early Bird Price"
                    value={currencyFormatter.format(eventInfo.earlyBirdPrice)}
                  />
                )}
                {eventInfo.earlyBirdDate && (
                  <InfoBlock
                    icon={<CalendarDays width={20} height={20} />}
                    label="Early Bird Deadline"
                    value={formatEventDate(
                      eventInfo.earlyBirdDate,
                      eventInfo.earlyBirdDate,
                    )}
                  />
                )}
                <InfoBlock
                  icon={<CalendarDays width={20} height={20} />}
                  label="Registration Close Date"
                  value={
                    eventInfo.registrationCloseDate
                      ? formatUaeDate(eventInfo.registrationCloseDate)
                      : "Not set (legacy event)"
                  }
                />
                <InfoBlock
                  icon={<Banknote width={20} height={20} />}
                  label="Revenue"
                  value={currencyFormatter.format(eventInfo.revenue)}
                />
                <InfoBlock
                  icon={<Banknote width={20} height={20} />}
                  label="Stripe Revenue"
                  value={currencyFormatter.format(eventInfo.revenueStripe)}
                />
                <InfoBlock
                  icon={<Banknote width={20} height={20} />}
                  label="Other Revenue"
                  value={currencyFormatter.format(eventInfo.revenueSelf)}
                />
              </>
            )}
          </div>
        </div>

        <hr />

        <section className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <h2 className="font-bold">Registered Participants</h2>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={
                  participantsCollapsed
                    ? "Expand participants"
                    : "Collapse participants"
                }
                aria-expanded={!participantsCollapsed}
                onClick={() => setParticipantsCollapsed((v) => !v)}
              >
                <ChevronDown
                  width={16}
                  height={16}
                  className={cn(
                    "transition-transform",
                    !participantsCollapsed && "rotate-180"
                  )}
                />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddParticipant(true)}
              >
                <UserPlus className="mr-1 h-4 w-4" />
                Add participant
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadAllRegistrations}
                disabled={downloadingAllRegs || participants.length === 0}
              >
                <Download className="mr-1 h-4 w-4" />
                {downloadingAllRegs ? "Downloading..." : "Download All Registrations"}
              </Button>
              <p className="text-sm text-muted-foreground">
                {filteredParticipants.length} of {participants.length}
              </p>
            </div>
          </div>
          {!participantsCollapsed && (
            <>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30"
                onChange={(e) => setParticipantSearch(e.target.value)}
                placeholder="Search by name"
                type="search"
                value={participantSearch}
              />
            </label>

            <div className="flex gap-1 rounded-lg border p-1">
              {(["all", "leaders", "students"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setParticipantFilter(f)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors",
                    participantFilter === f
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="flex gap-1 rounded-lg border p-1">
              {(["all", "paid", "unpaid"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPaidFilter(f)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors",
                    paidFilter === f
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="flex gap-1 rounded-lg border p-1">
              {(["all", "earlyBird", "regular"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setEarlyBirdFilter(f)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors",
                    earlyBirdFilter === f
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f === "earlyBird" ? "early bird" : f}
                </button>
              ))}
            </div>

            <div className="flex gap-1 rounded-lg border p-1">
              {(["name", "age"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setParticipantSort(s)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-sm font-medium capitalize transition-colors",
                    participantSort === s
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          {participantsLoading ? (
            <p className="mt-4 text-muted-foreground">Loading participants...</p>
          ) : participants.length === 0 ? (
            <p className="mt-4 text-muted-foreground">No participants registered</p>
          ) : filteredParticipants.length === 0 ? (
            <p className="mt-4 text-muted-foreground">
              No participants match the current filters
            </p>
          ) : (
            <div className="mt-4 divide-y rounded-lg border">
              {pagedParticipants.map((p) => (
                <div className="flex items-start gap-3 p-3" key={p.id}>
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <Users className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link className="font-semibold hover:underline" href={`/admin/profiles/${p.profileId}`}>{p.name}</Link>
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          p.paid
                            ? "bg-green-800 text-white"
                            : "bg-red-800 text-white"
                        }`}
                      >
                        {p.paid ? "PAID" : "UNPAID"}
                      </span>
                      <CheckInStatusPill status={p.checkInStatus} />
                      {p.paid && (
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-xs font-semibold",
                            p.paymentMethod === "STRIPE"
                              ? "bg-purple-800 text-white"
                              : "bg-slate-600 text-white"
                          )}
                        >
                          {p.paymentMethod === "STRIPE" ? "STRIPE" : "OTHER"}
                        </span>
                      )}
                      {!p.paid && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayTarget(p);
                            setPayMethod("SELF");
                            setPayEarlyBird(
                              !!eventInfo?.earlyBirdPrice &&
                                !!eventInfo?.earlyBirdDate &&
                                new Date() <= new Date(eventInfo.earlyBirdDate)
                            );
                            setShowPayConfirm(true);
                          }}
                          className="flex cursor-pointer items-center gap-1 rounded-md border border-green-700 px-2 py-0.5 text-xs font-semibold text-green-700 transition-colors hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950"
                        >
                          <CheckCircle className="size-3" />
                          Mark as paid
                        </button>
                      )}
                      {!p.paid && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemoveTarget(p);
                            setShowRemoveConfirm(true);
                          }}
                          className="flex cursor-pointer items-center gap-1 rounded-md border border-red-700 px-2 py-0.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                        >
                          <Trash2 className="size-3" />
                          Remove
                        </button>
                      )}
                      {p.paid && (
                        <button
                          type="button"
                          onClick={() => handleToggleEarlyBird(p)}
                          className={cn(
                            "flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors",
                            p.earlyBird
                              ? "border-teal-700 bg-teal-100 text-teal-800 hover:bg-teal-200 dark:border-teal-500 dark:bg-teal-900/40 dark:text-teal-200 dark:hover:bg-teal-900/60"
                              : "border-border bg-muted text-muted-foreground hover:bg-muted/70"
                          )}
                        >
                          {p.earlyBird ? "Early Bird" : "Regular"}
                        </button>
                      )}
                      {isLeaderParticipant(p) ? (
                        <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-900/40 dark:text-blue-200">
                          Leader
                        </span>
                      ) : (
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          Student
                        </span>
                      )}
                      {isCheckInStaff(p) && (
                        <span className="rounded-md bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
                          Check-in staff
                        </span>
                      )}
                      {p.hiddenInGroup && (
                        <span
                          className="flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                          title="This leader belongs to their group but is hidden from other group members"
                        >
                          <EyeOff className="size-3" />
                          Hidden in group
                        </span>
                      )}
                      {isLeaderParticipant(p) && (
                        <ParticipantRolesDropdown
                          participant={p}
                          eventId={params.id}
                          primaryRoleOptions={primaryRoles}
                          secondaryRoleOptions={secondaryRoles}
                          onSaved={(roles) =>
                            setParticipants((prev) =>
                              prev.map((x) =>
                                x.id === p.id ? { ...x, ...roles } : x
                              )
                            )
                          }
                        />
                      )}
                      {!isLeaderParticipant(p) && (() => {
                        const cat = p.ageCategory || (p.age != null ? (p.age >= 16 ? "SENIOR" : "JUNIOR") : null);
                        if (!cat) return null;
                        return (
                          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            cat === "SENIOR"
                              ? "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200"
                              : "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200"
                          }`}>
                            {cat === "SENIOR" ? "Senior" : "Junior"}
                          </span>
                        );
                      })()}
                      {p.gender && p.age != null && (() => {
                        const letter = p.gender === "MALE" ? "M" : "F";
                        return (
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${letter === "M" ? "bg-blue-900 text-blue-200" : "bg-pink-700 text-pink-200"}`}>
                            {letter}{p.age}
                          </span>
                        );
                      })()}
                      {p.selfPay && (
                        <span className="rounded-md bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                          Scholarship
                        </span>
                      )}
                      {!isLeaderParticipant(p) && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            p.parentVerified
                              ? "bg-green-100 text-green-800"
                              : "bg-orange-100 text-orange-800"
                          }`}
                        >
                          {p.parentVerified
                            ? "Parent verified"
                            : "Parent pending"}
                        </span>
                      )}
                      {!isLeaderParticipant(p) && !p.parentVerified && (
                        <button
                          type="button"
                          onClick={() => {
                            setApproveTarget(p);
                            setShowApproveConfirm(true);
                          }}
                          className="flex cursor-pointer items-center gap-1 rounded-md border border-orange-700 px-2 py-0.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950"
                        >
                          <CheckCircle className="size-3" />
                          Approve parent
                        </button>
                      )}
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-0.5 text-sm text-muted-foreground">
                      {p.church && <p>{p.church}</p>}
                      {p.phone && <p>{p.phone}</p>}
                      {p.group && <p>Group: {p.group}</p>}
                      {p.room && <p>Room: {p.room}</p>}
                      {p.gender && <p className="capitalize">{p.gender.toLowerCase()}</p>}
                      <p>Shirt: {p.shirtSize || "Not provided"}</p>
                      <p>Swimming: {p.swimming ? "Yes" : "No"}</p>
                      <p>Swim Permit: {p.swimmingPermission ? "Yes" : "No"}</p>
                      <p>Media: {p.mediaConsent ? "Yes" : "No"}</p>
                      {p.spouse && <p>Spouse: {p.spouse}</p>}
                      {p.emergencyName && (
                        <p>
                          Emergency: {p.emergencyName}
                          {p.emergencyPhone && ` (${p.emergencyPhone})`}
                        </p>
                      )}
                      {p.notes && <p>Notes: {p.notes}</p>}
                      {p.roommate && <p>Ideal roommate (unconfirmed): {p.roommate}</p>}
                      {p.additionalAnswers.map((answer) => (
                        <p key={answer.id} className="col-span-2 whitespace-pre-wrap">
                          {answer.label}: {answer.value}
                        </p>
                      ))}
                    </div>
                    {(p.parentOneName ||
                      p.parentOneEmail ||
                      p.parentOnePhone) && (
                      <>
                        <hr className="my-2 border-border" />
                        <div className="grid grid-cols-2 gap-0.5 text-sm text-muted-foreground">
                          <p>
                            Parent: {p.parentOneName || "N/A"}
                          </p>
                          {p.parentOneEmail && (
                            <p>Email: {p.parentOneEmail}</p>
                          )}
                          {p.parentOnePhone && (
                            <p>Contact: {p.parentOnePhone}</p>
                          )}
                        </div>
                      </>
                    )}
                    {p.primaryLeaderRole && (
                      <div className="mt-1 grid grid-cols-2 gap-0.5 text-xs text-muted-foreground">
                        <p>Primary: {leaderRoleLabel(p.primaryLeaderRole, roleInfo)}</p>
                        {p.secondaryLeaderRoles.length > 0 && (
                          <p>
                            Secondary:{" "}
                            {p.secondaryLeaderRoles
                              .map((role) => leaderRoleLabel(role, roleInfo))
                              .join(", ")}
                          </p>
                        )}
                      </div>
                    )}
                    {(p.medications.length > 0 || p.allergies.length > 0) && (
                      <div className="mt-1 grid grid-cols-2 gap-0.5 text-xs text-muted-foreground">
                        {p.medications.length > 0 && (
                          <p>Medications: {p.medications.join(", ")}</p>
                        )}
                        {p.allergies.length > 0 && (
                          <p className="text-red-600">Allergies: {p.allergies.join(", ")}</p>
                        )}
                      </div>
                    )}
                    {isLeaderParticipant(p) && p.safeguardingDoc && (
                      <a
                        href={participantDocUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 rounded-md border border-primary px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                      >
                        <FileText className="size-3" />
                        View Document
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {filteredParticipants.length > PARTICIPANT_PAGE_SIZE && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Page {safeParticipantPage} of {totalParticipantPages} ·{" "}
                {filteredParticipants.length} participants
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safeParticipantPage <= 1}
                  onClick={() => setParticipantPage(safeParticipantPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safeParticipantPage >= totalParticipantPages}
                  onClick={() => setParticipantPage(safeParticipantPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
            </>
          )}
        </section>
        <RequiredActionsManager
          eventId={params.id}
          formOpen={showActionForm}
          onFormOpenChange={setShowActionForm}
        />
      </div>

      {showAddParticipant && (
        <AddParticipantModal
          eventId={params.id}
          price={eventInfo.price}
          registeredProfileIds={participants.map((p) => p.profileId)}
          signUps={eventInfo.paidSignUps}
          capacity={eventInfo.capacity}
          primaryRoles={primaryRoles}
          secondaryRoles={secondaryRoles}
          additionalQuestions={eventInfo.additionalQuestions}
          onClose={() => setShowAddParticipant(false)}
          onAdded={refreshParticipantData}
        />
      )}

      {showRegistrationPreview && eventInfo && (
        <RegistrationFormPreviewModal
          eventName={eventInfo.name}
          requirements={{
            requireSafeguardingDoc: eventInfo.requireSafeguardingDoc,
            requirePrimaryLeaderRole: eventInfo.requirePrimaryLeaderRole,
            requireSecondaryLeaderRoles: eventInfo.requireSecondaryLeaderRoles,
            requireSwimmingPermission: eventInfo.requireSwimmingPermission,
            requireShirtSize: eventInfo.requireShirtSize,
            requireMediaConsent: eventInfo.requireMediaConsent,
            requireNotes: eventInfo.requireNotes,
            requireRoommate: eventInfo.requireRoommate,
          }}
          price={eventInfo.price}
          questions={eventInfo.additionalQuestions ?? []}
          registrationAudience={eventInfo.registrationAudience ?? "ALL"}
          primaryRoles={primaryRoles}
          secondaryRoles={secondaryRoles}
          onClose={() => setShowRegistrationPreview(false)}
        />
      )}

      {showCloseConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Close Event</span>
              <button
                type="button"
                onClick={() => setShowCloseConfirm(false)}
                className="cursor-pointer"
              >
                <XIcon width={24} height={24} />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to close <strong>{eventInfo?.name}</strong>? Registrations will no longer be accepted.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCloseConfirm(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleCloseEvent} disabled={closing}>
                {closing ? "Closing..." : "Yes, close event"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Delete Event</span>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="cursor-pointer"
              >
                <XIcon width={24} height={24} />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete <strong>{eventInfo?.name}</strong>? This permanently removes the event and its setup. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteEvent} disabled={deleting}>
                {deleting ? "Deleting..." : "Yes, delete event"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showPayConfirm && payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Mark as Paid</span>
              <button
                type="button"
                onClick={() => { setShowPayConfirm(false); setPayTarget(null); }}
                className="cursor-pointer"
              >
                <XIcon width={24} height={24} />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to mark <strong>{payTarget.name}</strong>&apos;s registration as paid? This confirms that payment has been received.
            </p>
            <div className="flex flex-col gap-2">
              <Label>Price type</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayEarlyBird(true)}
                  disabled={!eventInfo?.earlyBirdPrice}
                  className={cn(
                    "flex flex-col rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                    payEarlyBird
                      ? "border-green-700 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300"
                      : "border-border bg-muted text-muted-foreground hover:bg-muted/70",
                    !eventInfo?.earlyBirdPrice &&
                      "cursor-not-allowed opacity-50"
                  )}
                >
                  Early bird
                  <span className="text-xs font-normal">
                    {eventInfo?.earlyBirdPrice
                      ? currencyFormatter.format(eventInfo.earlyBirdPrice)
                      : "Not configured"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayEarlyBird(false)}
                  className={cn(
                    "flex flex-col rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                    !payEarlyBird
                      ? "border-green-700 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-300"
                      : "border-border bg-muted text-muted-foreground hover:bg-muted/70"
                  )}
                >
                  Regular
                  <span className="text-xs font-normal">
                    {eventInfo ? currencyFormatter.format(eventInfo.price) : ""}
                  </span>
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Payment method</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMethod("STRIPE")}
                  className={cn(
                    "flex flex-col rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                    payMethod === "STRIPE"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted text-muted-foreground hover:bg-muted/70"
                  )}
                >
                  Stripe
                  <span className="text-xs font-normal">
                    Received via Stripe
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod("SELF")}
                  className={cn(
                    "flex flex-col rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                    payMethod === "SELF"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-muted text-muted-foreground hover:bg-muted/70"
                  )}
                >
                  Other
                  <span className="text-xs font-normal">
                    Paid outside Stripe
                  </span>
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowPayConfirm(false); setPayTarget(null); }}>
                Cancel
              </Button>
              <Button onClick={handleMarkPaid} disabled={markingPaid} className="bg-green-700 hover:bg-green-800">
                <CheckCircle />
                {markingPaid ? "Marking..." : "Yes, mark as paid"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showApproveConfirm && approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Approve parent</span>
              <button
                type="button"
                onClick={() => {
                  setShowApproveConfirm(false);
                  setApproveTarget(null);
                }}
                className="cursor-pointer"
              >
                <XIcon width={24} height={24} />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Mark <strong>{approveTarget.name}</strong>&apos;s registration as
              parent-approved? This confirms consent has been received and
              removes the parent-approval blocker so payment can proceed.
            </p>
            {approveTarget.parentOneName || approveTarget.parentOneEmail ? (
              <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                Parent on file: {approveTarget.parentOneName || "N/A"}
                {approveTarget.parentOneEmail
                  ? ` (${approveTarget.parentOneEmail})`
                  : ""}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowApproveConfirm(false);
                  setApproveTarget(null);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleApproveParent}
                disabled={approvingParent}
                className="bg-orange-700 hover:bg-orange-800"
              >
                <CheckCircle />
                {approvingParent ? "Approving..." : "Yes, approve parent"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showRemoveConfirm && removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Remove participant</span>
              <button
                type="button"
                onClick={() => {
                  setShowRemoveConfirm(false);
                  setRemoveTarget(null);
                }}
                className="cursor-pointer"
              >
                <XIcon width={24} height={24} />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Remove <strong>{removeTarget.name}</strong>&apos;s unpaid
              registration from this event? Their account will stay, but the
              registration cannot be restored.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowRemoveConfirm(false);
                  setRemoveTarget(null);
                }}
                disabled={removingParticipant}
              >
                Cancel
              </Button>
              <Button
                onClick={handleRemoveParticipant}
                disabled={removingParticipant}
                className="bg-red-700 hover:bg-red-800"
              >
                <Trash2 />
                {removingParticipant ? "Removing..." : "Yes, remove"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoBlock({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-4">
      <span className="flex items-center gap-2 font-bold">
        {icon}
        {label}
      </span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function ParticipantRolesDropdown({
  participant,
  eventId,
  primaryRoleOptions,
  secondaryRoleOptions,
  onSaved,
}: {
  participant: Participant;
  eventId: string;
  primaryRoleOptions: LeaderRoleOption[];
  secondaryRoleOptions: LeaderRoleOption[];
  onSaved: (roles: {
    primaryLeaderRole: string;
    secondaryLeaderRoles: string[];
  }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [primaryRole, setPrimaryRole] = useState(
    participant.primaryLeaderRole || "",
  );
  const [secondaryRoles, setSecondaryRoles] = useState<string[]>(
    participant.secondaryLeaderRoles,
  );
  const [saving, setSaving] = useState(false);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    // Re-sync the drafts whenever the popover opens so it always reflects the
    // latest saved values after another admin edit.
    if (next) {
      setPrimaryRole(participant.primaryLeaderRole || "");
      setSecondaryRoles(participant.secondaryLeaderRoles);
    }
  }

  function toggleSecondaryRole(role: string) {
    setSecondaryRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  }

  function roleLabel(role: string) {
    return (
      [...primaryRoleOptions, ...secondaryRoleOptions].find(
        (option) => option.value === role,
      )?.label ?? leaderRoleLabel(role)
    );
  }

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch(
        `/admin/events/${eventId}/participants/${participant.id}`,
        {
          primaryLeaderRole: primaryRole || null,
          secondaryLeaderRoles: secondaryRoles,
        },
      );
      onSaved({
        primaryLeaderRole: primaryRole,
        secondaryLeaderRoles: secondaryRoles,
      });
      toast.success(`Roles updated for ${participant.name}`);
      setOpen(false);
    } catch (err) {
      const message = (
        err as { response?: { data?: { message?: string } } }
      ).response?.data?.message;
      toast.error(message || "Could not update roles");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronDown className="size-3" />
          Assign roles
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Leader roles</span>
            <span className="text-xs text-muted-foreground">
              {participant.name}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Primary role</Label>
            <Select
              value={primaryRole || "__none__"}
              onValueChange={(value) =>
                setPrimaryRole(value === "__none__" ? "" : value)
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select primary role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No primary role</SelectItem>
                {primaryRoleOptions.map((role) => (
                  <SelectItem key={role.value} value={role.value}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Secondary roles</Label>
            <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto rounded-md border p-1">
              {secondaryRoleOptions.map((role) => (
                <label
                  key={role.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer accent-primary"
                    checked={secondaryRoles.includes(role.value)}
                    onChange={() => toggleSecondaryRole(role.value)}
                  />
                  {role.label}
                </label>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              The Registration role grants access to this event&apos;s check-in
              page.
            </p>
          </div>

          {primaryRole && (
            <p className="rounded-md bg-muted px-2 py-1.5 text-xs text-muted-foreground">
              Primary: {roleLabel(primaryRole)}
              {secondaryRoles.length > 0 &&
                ` · Secondary: ${secondaryRoles.map(roleLabel).join(", ")}`}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
