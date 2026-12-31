import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  ImagePlus,
  Plus,
  QrCode,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type {
  EventItem,
  FoodChoice,
  FoodSummary,
  ParticipantEntry,
  SiteConfig,
  StaffFoodChoice,
} from '../types';
import { apiRequest, resolveApiUrl } from '../lib/api';
import { compressImageToBase64, formatBase64SizeKb } from '../lib/imageToBase64';
import { getEventLogoUrl } from '../lib/logos';
import { useToast } from './Toast';

const MAX_PARTICIPANTS = 19;
const MAX_EVENTS_PER_PARTICIPANT = 2;

interface RegistrationModalProps {
  open: boolean;
  config: SiteConfig;
  events: EventItem[];
  preselectedEventTitle?: string;
  onClose: () => void;
}

interface ConfirmationPass {
  pass_code: string;
  college: string;
  department: string;
  staff_attending?: boolean;
  staff_name: string;
  staff_phone: string;
  total_participants: number;
  fee_per_participant: number;
  total_amount: number;
  amount_label: string;
  food_summary: FoodSummary;
  events_selected: string[];
  event_teams: Array<{
    event_title: string;
    members: Array<{ id: string; name: string; class_name?: string }>;
  }>;
  transaction_id: string;
  status: string;
}

const STEPS = [
  { id: 1, label: 'Details' },
  { id: 2, label: 'Events' },
  { id: 3, label: 'Team Name' },
  { id: 4, label: 'Food & Count' },
  { id: 5, label: 'Payment' },
] as const;

interface LotItem {
  name: string;
  status: 'available' | 'selected_by_me' | 'unavailable';
}

function makeLotSessionId(): string {
  return `lot-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseTeamLimit(participantsLabel: string): number {
  const m = String(participantsLabel || '').match(/\d+/);
  return m ? Math.max(1, Number(m[0])) : 5;
}

// All events EXCEPT "Talent Spot Light" (As You Like It) require the EXACT team size.
function isFlexibleTeamEvent(title: string, category?: string): boolean {
  const t = String(title || '').trim().toLowerCase();
  const c = String(category || '').trim().toLowerCase();
  return t.includes('talent spot light') || c.includes('as you like it');
}

function parseFeeAmount(feeStr: string): number {
  const m = String(feeStr || '').replace(/,/g, '').match(/\d+/);
  return m ? Number(m[0]) : 250;
}

// Parallel morning events that clash with each other (X).
// Eco Face (11:00 AM–12:30 PM) clashes with the morning group AND Promptopia (12:00–1:00 PM).
// Fantasy Story (Online) & Talent Spot Light (2:00–4:00 PM) are compatible (✓) with every event.
const PARALLEL_MORNING_GROUP = new Set([
  'mystery awaits',
  'word rush',
  'idea ignite',
  'e-sports',
  'esports',
  'eco face',
]);

function eventsClash(titleA: string, titleB: string): boolean {
  const a = String(titleA || '').trim().toLowerCase();
  const b = String(titleB || '').trim().toLowerCase();
  if (!a || !b || a === b) return false;
  if (PARALLEL_MORNING_GROUP.has(a) && PARALLEL_MORNING_GROUP.has(b)) return true;
  if (
    (a === 'eco face' && b === 'promptopia') ||
    (a === 'promptopia' && b === 'eco face')
  ) {
    return true;
  }
  return false;
}

function makeParticipant(): ParticipantEntry {
  return {
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    class_name: '',
    phone: '',
    food: '',
  };
}

export function RegistrationModal({
  open,
  config,
  events,
  preselectedEventTitle,
  onClose,
}: RegistrationModalProps) {
  const { push } = useToast();
  const selectableEvents = useMemo(
    () => events.filter((e) => e.slug !== 'valedictory'),
    [events]
  );
  const feePerStudent = useMemo(
    () => parseFeeAmount(config.registration.fee),
    [config.registration.fee]
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [error, setError] = useState('');
  const scrollBodyRef = React.useRef<HTMLDivElement>(null);

  const showError = (msg: string) => {
    setError(msg);
    push(msg, 'error');
  };

  useEffect(() => {
    if (error && scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  // Step 1: College, Staff & Overall Participants List (NO defaults for Yes/No or Veg/Non-Veg)
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [staffAttending, setStaffAttending] = useState<boolean | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [email, setEmail] = useState('');
  const [staffFood, setStaffFood] = useState<StaffFoodChoice>('');
  const [participants, setParticipants] = useState<ParticipantEntry[]>([
    makeParticipant(),
  ]);

  // Step 2: Selected events, assigned participant IDs & unassigned warning
  const [eventSelections, setEventSelections] = useState<Record<string, string[]>>({});
  const [unassignedWarning, setUnassignedWarning] = useState<ParticipantEntry[] | null>(null);

  // Step 3: Real-time Lot Name selection (temporary hold while filling, hidden once submitted)
  const [lotSessionId, setLotSessionId] = useState<string>(() => makeLotSessionId());
  const [lots, setLots] = useState<LotItem[]>([]);
  const [lotsLoading, setLotsLoading] = useState(false);
  const [lotsError, setLotsError] = useState('');
  const [lotBusyName, setLotBusyName] = useState<string | null>(null);
  const [selectedLot, setSelectedLot] = useState('');
  const selectedLotRef = React.useRef('');
  const lotSessionRef = React.useRef(lotSessionId);
  const confirmedRef = React.useRef(false);

  // Step 5: Payment
  const [transactionId, setTransactionId] = useState('');
  const [proofBase64, setProofBase64] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmationPass | null>(null);

  useEffect(() => {
    selectedLotRef.current = selectedLot;
  }, [selectedLot]);

  useEffect(() => {
    lotSessionRef.current = lotSessionId;
  }, [lotSessionId]);

  useEffect(() => {
    confirmedRef.current = Boolean(confirmation);
  }, [confirmation]);

  const fetchLots = React.useCallback(async (showSpinner = false) => {
    if (showSpinner) setLotsLoading(true);
    try {
      const res = await apiRequest<{ lots: LotItem[] }>(
        `/api/public/lots?session_id=${encodeURIComponent(lotSessionRef.current)}`,
        { showLoader: false }
      );
      setLots(res.lots || []);
      setLotsError('');
      if (selectedLotRef.current) {
        const stillMine = (res.lots || []).find(
          (l) => l.name.toLowerCase() === selectedLotRef.current.toLowerCase()
        );
        if (!stillMine || stillMine.status === 'unavailable') {
          setSelectedLot('');
        }
      }
    } catch (err: any) {
      if (lots.length === 0 || showSpinner) {
        setLotsError(
          err?.message || 'Unable to load team names right now. Please click Refresh.'
        );
      }
    } finally {
      if (showSpinner) setLotsLoading(false);
    }
  }, [lots.length]);

  const releaseCurrentLot = React.useCallback(() => {
    const lot = selectedLotRef.current;
    const sid = lotSessionRef.current;
    if (!lot || !sid || confirmedRef.current) return;
    fetch(resolveApiUrl('/api/public/lots/release'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ session_id: sid, lot_name: lot }),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const handleSelectLot = async (lot: LotItem) => {
    if (lot.status === 'unavailable' || lotBusyName) return;
    setError('');
    setLotBusyName(lot.name);
    try {
      if (selectedLot && selectedLot.toLowerCase() === lot.name.toLowerCase()) {
        await apiRequest('/api/public/lots/release', {
          method: 'POST',
          showLoader: false,
          body: JSON.stringify({ session_id: lotSessionId, lot_name: lot.name }),
        });
        setSelectedLot('');
        await fetchLots(false);
        return;
      }
      const res = await apiRequest<{ lots: LotItem[] }>('/api/public/lots/hold', {
        method: 'POST',
        showLoader: false,
        body: JSON.stringify({ lot_name: lot.name, session_id: lotSessionId }),
      });
      setLots(res.lots || []);
      setSelectedLot(lot.name);
      push(`Team Name "${lot.name}" reserved for you!`, 'success');
    } catch (err: any) {
      showError(err?.message || `"${lot.name}" is unavailable. Please choose another lot.`);
      await fetchLots(false);
    } finally {
      setLotBusyName(null);
    }
  };

  // Poll live lot status every 4s while on Step 3
  useEffect(() => {
    if (!open || confirmation || step !== 3) return;
    fetchLots(lots.length === 0);
    const id = window.setInterval(() => {
      fetchLots(false);
    }, 4000);
    return () => window.clearInterval(id);
  }, [open, confirmation, step, fetchLots]);

  // Keep user's held lot alive while filling remaining steps (renew every 60s)
  useEffect(() => {
    if (!open || confirmation || !selectedLot) return;
    const id = window.setInterval(() => {
      apiRequest('/api/public/lots/hold', {
        method: 'POST',
        showLoader: false,
        body: JSON.stringify({ lot_name: selectedLot, session_id: lotSessionId }),
      }).catch(() => {});
    }, 60_000);
    return () => window.clearInterval(id);
  }, [open, confirmation, selectedLot, lotSessionId]);

  // Release temporary lot hold on browser tab close
  useEffect(() => {
    const onUnload = () => {
      releaseCurrentLot();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      releaseCurrentLot();
    };
  }, [releaseCurrentLot]);

  const handleCloseModal = React.useCallback(() => {
    if (!confirmedRef.current && selectedLotRef.current) {
      releaseCurrentLot();
      setSelectedLot('');
    }
    onClose();
  }, [onClose, releaseCurrentLot]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKey);
    if (preselectedEventTitle) {
      setEventSelections((prev) =>
        prev[preselectedEventTitle]
          ? prev
          : { ...prev, [preselectedEventTitle]: [] }
      );
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, preselectedEventTitle, handleCloseModal]);

  const validParticipants = useMemo(
    () => participants.filter((p) => p.name.trim() && p.class_name.trim()),
    [participants]
  );

  // Derived food counts & fee calculation
  const effectiveStaffFood: StaffFoodChoice =
    staffAttending === true ? staffFood : 'none';
  const studentVeg = participants.filter((p) => p.food === 'veg').length;
  const studentNonVeg = participants.filter((p) => p.food === 'non_veg').length;
  const staffVeg = effectiveStaffFood === 'veg' ? 1 : 0;
  const staffNonVeg = effectiveStaffFood === 'non_veg' ? 1 : 0;
  const totalVeg = studentVeg + staffVeg;
  const totalNonVeg = studentNonVeg + staffNonVeg;
  const totalParticipants = participants.length;
  const totalAmount = totalParticipants * feePerStudent;
  const selectedEventTitles = Object.keys(eventSelections);

  const updateParticipant = (id: string, patch: Partial<ParticipantEntry>) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const addParticipantRow = () => {
    if (participants.length >= MAX_PARTICIPANTS) {
      push(`Maximum ${MAX_PARTICIPANTS} participants allowed per college.`, 'info');
      return;
    }
    setParticipants((prev) => [...prev, makeParticipant()]);
  };

  const removeParticipantRow = (id: string) => {
    if (participants.length <= 1) return;
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    setEventSelections((prev) => {
      const next: Record<string, string[]> = {};
      for (const [k, ids] of Object.entries(prev)) {
        next[k] = ids.filter((mid) => mid !== id);
      }
      return next;
    });
  };

  const toggleEventCard = (title: string) => {
    setEventSelections((prev) => {
      const next = { ...prev };
      if (title in next) {
        delete next[title];
      } else {
        next[title] = [];
      }
      return next;
    });
  };

  const findMemberClash = (
    eventTitle: string,
    memberId: string,
    selections: Record<string, string[]> = eventSelections
  ): string | null => {
    for (const [otherTitle, ids] of Object.entries(selections)) {
      if (ids.includes(memberId) && eventsClash(eventTitle, otherTitle)) {
        return otherTitle;
      }
    }
    return null;
  };

  const getMemberAssignedEvents = (
    memberId: string,
    selections: Record<string, string[]> = eventSelections
  ): string[] => {
    const events: string[] = [];
    for (const [title, ids] of Object.entries(selections)) {
      if (ids.includes(memberId)) events.push(title);
    }
    return events;
  };

  const toggleMemberForEvent = (eventTitle: string, memberId: string, maxLimit: number) => {
    setError('');
    setEventSelections((prev) => {
      const current = prev[eventTitle] || [];
      if (current.includes(memberId)) {
        return { ...prev, [eventTitle]: current.filter((id) => id !== memberId) };
      }

      const memberName =
        participants.find((p) => p.id === memberId)?.name || 'This participant';

      // Enforce maximum 2 events per participant
      const alreadyAssigned = getMemberAssignedEvents(memberId, prev);
      if (alreadyAssigned.length >= MAX_EVENTS_PER_PARTICIPANT) {
        const msg = `Limit reached! ${memberName} is already selected in ${alreadyAssigned.length} events (${alreadyAssigned.join(', ')}). One participant can join a maximum of ${MAX_EVENTS_PER_PARTICIPANT} events only.`;
        setError(msg);
        push(msg, 'error');
        return prev;
      }

      // Check timing clash matrix before allowing assignment
      const clashEvent = findMemberClash(eventTitle, memberId, prev);
      if (clashEvent) {
        const msg = `Timing clash! ${memberName} is already in ${clashEvent}. Same participant cannot join ${clashEvent} & ${eventTitle} (choose Talent Spot Light or Fantasy Story (Online) instead).`;
        setError(msg);
        push(msg, 'error');
        return prev;
      }

      if (current.length >= maxLimit) {
        push(`Maximum ${maxLimit} participant${maxLimit > 1 ? 's' : ''} allowed for ${eventTitle}`, 'info');
        return prev;
      }
      return { ...prev, [eventTitle]: [...current, memberId] };
    });
  };

  const validateStep1 = (): string | null => {
    if (college.trim().length < 2) return 'Please enter your College Name.';
    if (department.trim().length < 2) return 'Please enter your Department Name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid Contact Email.';
    }
    if (staffAttending === null) {
      return 'Please select Yes or No for Staff Accompanying.';
    }
    if (staffAttending === true) {
      if (staffName.trim().length < 2) return 'Please enter Staff In-charge Name.';
      if (!/^[0-9+\-\s]{8,20}$/.test(staffPhone.trim())) {
        return 'Please enter a valid Staff Mobile Number.';
      }
    }
    if (participants.length === 0) return 'Add at least one participant.';
    if (participants.length > MAX_PARTICIPANTS) {
      return `Maximum ${MAX_PARTICIPANTS} participants allowed.`;
    }
    for (let i = 0; i < participants.length; i++) {
      if (participants[i].name.trim().length < 2) {
        return `Enter full name (with initial at end) for Participant #${i + 1}.`;
      }
      if (participants[i].class_name.trim().length < 1) {
        return `Enter Class / Year for Participant #${i + 1}.`;
      }
      if (participants[i].food !== 'veg' && participants[i].food !== 'non_veg') {
        return `Please select Veg or Non-Veg for ${participants[i].name.trim() || `Participant #${i + 1}`}.`;
      }
    }
    return null;
  };

  const validateStep3 = (): string | null => {
    if (staffAttending === true && staffFood !== 'veg' && staffFood !== 'non_veg') {
      return 'Please select Veg or Non-Veg for the accompanying staff.';
    }
    for (let i = 0; i < participants.length; i++) {
      if (participants[i].food !== 'veg' && participants[i].food !== 'non_veg') {
        return `Please select Veg or Non-Veg for ${participants[i].name || `Participant #${i + 1}`}.`;
      }
    }
    return null;
  };

  const validateStep2 = (): string | null => {
    if (selectedEventTitles.length === 0) {
      return 'Please select at least one event.';
    }
    for (const title of selectedEventTitles) {
      const assigned = eventSelections[title] || [];
      const ev = selectableEvents.find((e) => e.title === title);
      const limit = parseTeamLimit(ev?.participants || '');
      const flexible = isFlexibleTeamEvent(title, ev?.category);

      if (assigned.length === 0) {
        return `Select participants for "${title}".`;
      }
      if (!flexible && assigned.length !== limit) {
        return `"${title}" requires exactly ${limit} participant${limit > 1 ? 's' : ''} (currently ${assigned.length} selected).`;
      }
      for (const mid of assigned) {
        const clash = findMemberClash(title, mid);
        if (clash) {
          const mName = participants.find((p) => p.id === mid)?.name || 'A participant';
          return `Timing clash: ${mName} cannot be assigned to both ${title} and ${clash}.`;
        }
        const memberEvents = getMemberAssignedEvents(mid);
        if (memberEvents.length > MAX_EVENTS_PER_PARTICIPANT) {
          const mName = participants.find((p) => p.id === mid)?.name || 'A participant';
          return `Limit exceeded: ${mName} can participate in a maximum of ${MAX_EVENTS_PER_PARTICIPANT} events only.`;
        }
      }
    }
    return null;
  };

  const getUnassignedParticipants = (): ParticipantEntry[] => {
    const assignedIds = new Set<string>();
    for (const ids of Object.values(eventSelections)) {
      ids.forEach((id) => assignedIds.add(id));
    }
    return participants.filter((p) => !assignedIds.has(p.id));
  };

  const handleApproveRemoveUnassigned = () => {
    if (!unassignedWarning) return;
    const removeSet = new Set(unassignedWarning.map((p) => p.id));
    setParticipants((prev) => prev.filter((p) => !removeSet.has(p.id)));
    push(
      `Removed ${unassignedWarning.length} unassigned participant${unassignedWarning.length > 1 ? 's' : ''}.`,
      'info'
    );
    setUnassignedWarning(null);
    setStep(3);
  };

  const validateLotStep = (): string | null => {
    if (!selectedLot) {
      return 'Please select an available Team Name to continue.';
    }
    return null;
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      const err = validateStep1();
      if (err) return showError(err);
      setStep(2);
    } else if (step === 2) {
      const err = validateStep2();
      if (err) return showError(err);
      const unassigned = getUnassignedParticipants();
      if (unassigned.length > 0) {
        setUnassignedWarning(unassigned);
        return;
      }
      setStep(3);
    } else if (step === 3) {
      const err = validateLotStep();
      if (err) return showError(err);
      setStep(4);
    } else if (step === 4) {
      const err = validateStep3();
      if (err) return showError(err);
      setStep(5);
    }
  };

  const handleBack = () => {
    setError('');
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCompressing(true);
    try {
      const b64 = await compressImageToBase64(file, {
        maxDimension: 900,
        quality: 0.72,
      });
      setProofBase64(b64);
      push(`Screenshot ready (${formatBase64SizeKb(b64)})`, 'success');
    } catch (err: any) {
      showError(err?.message || 'Could not process screenshot.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const err1 = validateStep1();
    if (err1) {
      setStep(1);
      return showError(err1);
    }
    const err2 = validateStep2();
    if (err2) {
      setStep(2);
      return showError(err2);
    }
    const errLot = validateLotStep();
    if (errLot) {
      setStep(3);
      return showError(errLot);
    }
    const err3 = validateStep3();
    if (err3) {
      setStep(4);
      return showError(err3);
    }
    if (transactionId.trim().length < 4) {
      return showError('Please enter your UPI Transaction / UTR ID.');
    }
    if (!proofBase64) {
      return showError('Please upload your payment proof screenshot.');
    }

    const pMap = new Map(participants.map((p) => [p.id, p]));
    const eventTeams = selectedEventTitles.map((title) => {
      const ev = selectableEvents.find((e) => e.title === title);
      const ids = (eventSelections[title] || []).filter((id) => pMap.has(id));
      return {
        event_id: ev?.id,
        event_title: title,
        member_ids: ids,
        members: ids.map((id) => {
          const p = pMap.get(id)!;
          return {
            id: p.id,
            name: p.name.trim(),
            class_name: p.class_name.trim(),
          };
        }),
      };
    });

    setSubmitting(true);
    try {
      const res = await apiRequest<{ registration: ConfirmationPass }>(
        '/api/public/register',
        {
          method: 'POST',
          body: JSON.stringify({
            college: college.trim(),
            department: department.trim(),
            staff_attending: staffAttending,
            staff_name: staffAttending ? staffName.trim() : '',
            staff_phone: staffAttending ? staffPhone.trim() : '',
            staff_food: effectiveStaffFood,
            email: email.trim(),
            participants: participants.map((p) => ({
              id: p.id,
              name: p.name.trim(),
              class_name: p.class_name.trim(),
              phone: (p.phone || '').trim(),
              food: p.food,
            })),
            event_teams: eventTeams,
            lot_name: selectedLot,
            lot_session_id: lotSessionId,
            transaction_id: transactionId.trim(),
            payment_proof_base64: proofBase64,
          }),
        }
      );
      confirmedRef.current = true;
      setConfirmation(res.registration);
      push('Registration submitted successfully!', 'success');
    } catch (err: any) {
      if (err?.status === 409) {
        setSelectedLot('');
        setStep(3);
        fetchLots(true);
      }
      showError(err?.message || 'Failed to submit registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAll = () => {
    if (!confirmedRef.current && selectedLotRef.current) {
      releaseCurrentLot();
    }
    confirmedRef.current = false;
    setStep(1);
    setCollege('');
    setDepartment('');
    setStaffAttending(null);
    setStaffName('');
    setStaffPhone('');
    setEmail('');
    setStaffFood('');
    setParticipants([makeParticipant()]);
    setEventSelections({});
    setUnassignedWarning(null);
    setSelectedLot('');
    setLotSessionId(makeLotSessionId());
    setLots([]);
    setTransactionId('');
    setProofBase64('');
    setError('');
    setConfirmation(null);
  };

  const copyUpi = () => {
    if (!config.registration.upiId) return;
    navigator.clipboard
      ?.writeText(config.registration.upiId)
      .then(() => push('UPI ID copied', 'success'))
      .catch(() => {});
  };

  const inputCls =
    'w-full rounded-xl border border-white/15 bg-black/75 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/75 focus:ring-2 focus:ring-[#10E86B]/20';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98a69e]';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[220] flex items-center justify-center bg-black/85 p-2.5 backdrop-blur-md sm:p-5"
          onClick={handleCloseModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong hud-corners relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:rounded-3xl"
          >
            {/* Header */}
            <div className="shrink-0 border-b border-white/10 bg-[#040705]/95 px-4 py-3.5 backdrop-blur-xl sm:px-7 sm:py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#10E86B]/45 bg-[#10E86B]/15 text-[#10E86B] sm:h-10 sm:w-10">
                    <Ticket className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </span>
                  <div>
                    <div className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.2em] text-[#10E86B] sm:text-[10px]">
                      Step-by-Step Registration
                    </div>
                    <h2 className="font-doomsday text-base font-black tracking-[0.1em] text-white sm:text-xl">
                      {config.brand.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close registration modal"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-white/75 transition hover:border-white/30 hover:text-white"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* 5-Step Progress Indicator */}
              {!confirmation && (
                <div className="mt-4 grid grid-cols-5 gap-1.5 sm:gap-2">
                  {STEPS.map((s) => {
                    const active = step === s.id;
                    const done = step > s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          if (s.id < step) {
                            setError('');
                            setStep(s.id);
                          }
                        }}
                        className="text-left"
                      >
                        <div
                          className="h-1 w-full rounded-full transition-colors"
                          style={{
                            background: done
                              ? '#10E86B'
                              : active
                              ? 'linear-gradient(90deg, #10E86B, #C9A44C)'
                              : 'rgba(255,255,255,0.1)',
                          }}
                        />
                        <div
                          className={`mt-1.5 truncate font-mono-tech text-[9px] font-semibold uppercase tracking-[0.12em] sm:text-[10px] ${
                            active
                              ? 'text-[#10E86B]'
                              : done
                              ? 'text-white/80'
                              : 'text-white/35'
                          }`}
                        >
                          {s.id}. {s.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scrollable Body */}
            <div
              ref={scrollBodyRef}
              className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6"
            >
              {confirmation ? (
                <div className="py-4 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#10E86B]/50 bg-[#10E86B]/15 text-[#10E86B]">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div className="font-mono-tech mt-4 text-[11px] uppercase tracking-[0.26em] text-[#10E86B]">
                    Registration Saved
                  </div>
                  <h3 className="font-doomsday mt-2 text-2xl font-black text-white sm:text-3xl">
                    PASS ID: {confirmation.pass_code}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs text-[#9aa3b8] sm:text-sm">
                    Your details, event teams, food counts, and payment proof screenshot are saved securely.
                  </p>

                  {/* Important Spam / 24h Confirmation Mail Alert Box */}
                  <div className="mx-auto mt-5 flex max-w-2xl items-start gap-3 rounded-2xl border border-[#C9A44C]/45 bg-[#C9A44C]/10 p-4 text-left">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A44C]" />
                    <div className="text-xs leading-relaxed text-[#f5e7bf] sm:text-sm">
                      <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#C9A44C]">
                        Important Notice — Confirmation Email
                      </div>
                      <p className="mt-1">
                        Your registration has been submitted successfully. Once our admin team verifies your details and payment, you will receive a confirmation email within <strong>24 hours</strong>. If you do not find it in your <strong>Inbox</strong>, please kindly check your <strong>Spam folder</strong>.
                      </p>
                      <p className="mt-2">
                        If you still do not receive a response within <strong>24 hours</strong>, please contact our coordinators:
                        {(config.contact.coordinators || []).length > 0 ? (
                          <span className="mt-1 block space-x-2 font-mono-tech text-[11px] text-white sm:text-xs">
                            {config.contact.coordinators.map((c, i) => (
                              <span key={`${c.name}-${i}`} className="inline-flex items-center gap-1">
                                {i > 0 && <span className="text-[#C9A44C]">•</span>}
                                <span>{c.name}:</span>
                                <a
                                  href={`tel:${c.phone}`}
                                  className="font-semibold text-[#10E86B] underline decoration-[#10E86B]/40 underline-offset-2 hover:text-[#4ade80]"
                                >
                                  {c.phone}
                                </a>
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span> <strong>{config.contact.email}</strong></span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="mx-auto mt-6 max-w-2xl space-y-4 rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-left text-xs sm:p-5 sm:text-sm">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#98a69e]">
                          College & Dept
                        </div>
                        <div className="mt-0.5 font-semibold text-white">
                          {confirmation.college}
                        </div>
                        <div className="text-xs text-[#b8c4be]">{confirmation.department}</div>
                      </div>
                      <div>
                        <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#98a69e]">
                          Staff In-charge
                        </div>
                        {confirmation.staff_attending !== false && confirmation.staff_name ? (
                          <>
                            <div className="mt-0.5 font-semibold text-white">
                              {confirmation.staff_name}{' '}
                              <span className="text-[10px] text-[#10E86B]">(Food Free)</span>
                            </div>
                            <div className="font-mono-tech text-xs text-[#b8c4be]">
                              {confirmation.staff_phone}
                            </div>
                          </>
                        ) : (
                          <div className="mt-0.5 text-xs text-[#9aa3b8]">
                            No staff accompanying
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-center">
                      <div>
                        <div className="font-display text-lg font-black text-white">
                          {confirmation.total_participants}
                        </div>
                        <div className="font-mono-tech text-[9px] uppercase text-[#98a69e]">
                          Students
                        </div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-black text-[#10E86B]">
                          {confirmation.food_summary.total_veg} / {confirmation.food_summary.total_non_veg}
                        </div>
                        <div className="font-mono-tech text-[9px] uppercase text-[#98a69e]">
                          Veg / Non-Veg
                        </div>
                      </div>
                      <div>
                        <div className="font-display text-lg font-black text-[#C9A44C]">
                          {confirmation.amount_label}
                        </div>
                        <div className="font-mono-tech text-[9px] uppercase text-[#98a69e]">
                          Paid (UTR {confirmation.transaction_id})
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#98a69e]">
                        Assigned Event Teams
                      </div>
                      {confirmation.event_teams.map((t) => (
                        <div
                          key={t.event_title}
                          className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#10E86B]">{t.event_title}:</span>{' '}
                          <span className="text-white/90">
                            {t.members
                              .map((m) => `${m.name}${m.class_name ? ` (${m.class_name})` : ''}`)
                              .join(', ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(confirmation.pass_code);
                        push('Pass ID copied', 'success');
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5 text-[#10E86B]" />
                      Copy Pass ID
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetAll();
                        onClose();
                      }}
                      className="rounded-xl px-6 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black"
                      style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form id="techsys-reg-form" onSubmit={handleSubmit} className="space-y-5">
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-red-500/60 bg-red-950/65 px-4 py-3 text-xs font-medium text-red-100"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span className="flex-1">{error}</span>
                      <button
                        type="button"
                        onClick={() => setError('')}
                        aria-label="Dismiss error"
                        className="text-red-300/70 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* ══════════════════════════════════════════════
                      STEP 1: COLLEGE, STAFF & OVERALL PARTICIPANTS
                  ══════════════════════════════════════════════ */}
                  {step === 1 && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-syne text-lg font-bold text-white">
                          1. College, Staff & Participants Details
                        </h3>
                        <p className="text-xs text-[#9aa3b8]">
                          Enter your college info, staff coordinator details (staff food is FREE), and the overall list of student participants with initials at the end.
                        </p>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className={labelCls}>College Name *</label>
                          <input
                            value={college}
                            onChange={(e) => setCollege(e.target.value)}
                            placeholder="e.g. Rajapalayam Rajus' College"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Department Name *</label>
                          <input
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            placeholder="e.g. Computer Science (UG & PG)"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Contact Email *</label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="dept@college.edu"
                            className={inputCls}
                          />
                        </div>
                        {/* Staff Attending Toggle */}
                        <div className="rounded-2xl border border-white/12 bg-black/45 p-4 sm:col-span-2">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C9A44C]">
                                Is a Staff In-charge Accompanying?
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#98a69e]">
                                Staff food &amp; entry are FREE (₹0). Select &quot;No&quot; if only students are coming.
                              </p>
                            </div>
                            <div className="flex gap-1.5 rounded-xl border border-white/12 bg-black/75 p-1">
                              <button
                                type="button"
                                onClick={() => setStaffAttending(true)}
                                className={`rounded-lg px-5 py-1.5 text-xs font-semibold transition ${
                                  staffAttending === true
                                    ? 'bg-[#10E86B] text-black'
                                    : 'text-[#98a69e] hover:text-white'
                                }`}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setStaffAttending(false);
                                  setStaffFood('none');
                                }}
                                className={`rounded-lg px-5 py-1.5 text-xs font-semibold transition ${
                                  staffAttending === false
                                    ? 'bg-[#C9A44C] text-black'
                                    : 'text-[#98a69e] hover:text-white'
                                }`}
                              >
                                No
                              </button>
                            </div>
                          </div>

                          {staffAttending === true && (
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                              <div>
                                <label className={labelCls}>Staff In-charge Name *</label>
                                <input
                                  value={staffName}
                                  onChange={(e) => setStaffName(e.target.value)}
                                  placeholder="e.g. Dr. / Mrs. / Mr. Name Initial"
                                  className={inputCls}
                                />
                              </div>
                              <div>
                                <label className={labelCls}>Staff Mobile Number *</label>
                                <input
                                  type="tel"
                                  value={staffPhone}
                                  onChange={(e) => setStaffPhone(e.target.value)}
                                  placeholder="10-digit staff mobile number"
                                  className={inputCls}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Overall Participants List (Max 14, Add button positioned below rows) */}
                      <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-4 sm:p-5">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-[#10E86B]" />
                            <h4 className="font-syne text-sm font-bold text-white">
                              Overall Participants List ({participants.length} / {MAX_PARTICIPANTS})
                            </h4>
                          </div>
                          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#98a69e]">
                            Max {MAX_PARTICIPANTS} Members
                          </span>
                        </div>

                        <div className="space-y-3">
                          {participants.map((p, idx) => (
                            <div
                              key={p.id}
                              className="grid items-end gap-2.5 rounded-xl border border-white/10 bg-black/50 p-3 sm:grid-cols-12"
                            >
                              <div className="sm:col-span-5">
                                <label className={labelCls}>
                                  #{idx + 1} Name (Initial at End) *
                                </label>
                                <input
                                  value={p.name}
                                  onChange={(e) =>
                                    updateParticipant(p.id, { name: e.target.value })
                                  }
                                  placeholder="e.g. Arun Kumar S"
                                  className={inputCls}
                                />
                              </div>
                              <div className="sm:col-span-4">
                                <label className={labelCls}>Class / Year *</label>
                                <input
                                  value={p.class_name}
                                  onChange={(e) =>
                                    updateParticipant(p.id, { class_name: e.target.value })
                                  }
                                  placeholder="e.g. III B.Sc CS"
                                  className={inputCls}
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className={labelCls}>Food *</label>
                                <select
                                  value={p.food}
                                  onChange={(e) =>
                                    updateParticipant(p.id, {
                                      food: e.target.value as FoodChoice,
                                    })
                                  }
                                  className={inputCls}
                                >
                                  <option value="" className="bg-[#050806]">
                                    Select
                                  </option>
                                  <option value="veg" className="bg-[#050806]">
                                    Veg
                                  </option>
                                  <option value="non_veg" className="bg-[#050806]">
                                    Non-Veg
                                  </option>
                                </select>
                              </div>
                              <div className="flex justify-end sm:col-span-1">
                                <button
                                  type="button"
                                  disabled={participants.length <= 1}
                                  onClick={() => removeParticipantRow(p.id)}
                                  title="Remove participant"
                                  className="rounded-lg border border-[#C9A44C]/30 bg-[#C9A44C]/10 p-2.5 text-[#C9A44C] hover:bg-[#C9A44C]/20 disabled:opacity-30"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={participants.length >= MAX_PARTICIPANTS}
                          onClick={addParticipantRow}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#10E86B]/50 bg-[#10E86B]/[0.08] px-4 py-3 text-xs font-semibold text-[#10E86B] transition hover:border-[#10E86B] hover:bg-[#10E86B]/16 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Plus className="h-4 w-4" />
                          {participants.length >= MAX_PARTICIPANTS
                            ? `Maximum ${MAX_PARTICIPANTS} Participants Reached`
                            : `Add Participant (${participants.length} / ${MAX_PARTICIPANTS})`}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ══════════════════════════════════════════════
                      STEP 2: EVENT-WISE TEAM MEMBER ASSIGNMENT
                  ══════════════════════════════════════════════ */}
                  {step === 2 && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="font-syne text-lg font-bold text-white">
                          2. Select Events &amp; Assign Team Members
                        </h3>
                        <p className="text-xs text-[#9aa3b8]">
                          Click any event to reveal its member picker, then choose which students from Step 1 are participating in that event.
                        </p>

                        {/* Event Compatibility Alert Strip */}
                        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#C9A44C]/40 bg-[#C9A44C]/[0.08] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#f0d899]">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A44C]" />
                          <div>
                            <strong>Timing Clash Rule:</strong> The same participant cannot join two of{' '}
                            <strong>Mystery Awaits</strong>, <strong>Word Rush</strong>,{' '}
                            <strong>Idea Ignite</strong>, <strong>E-Sports</strong>, or{' '}
                            <strong>Eco Face</strong> (morning slot).{' '}
                            <strong>Eco Face</strong> (11:00 AM–12:30 PM) also overlaps{' '}
                            <strong>Promptopia</strong> (12:00–1:00 PM).{' '}
                            <strong>Fantasy Story (Online)</strong> &amp;{' '}
                            <strong>Talent Spot Light</strong> can be combined with any event.
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {selectableEvents.map((ev) => {
                          const isSelected = ev.title in eventSelections;
                          const assignedIds = eventSelections[ev.title] || [];
                          const limit = parseTeamLimit(ev.participants);
                          const flexible = isFlexibleTeamEvent(ev.title, ev.category);
                          const exactMet = flexible
                            ? assignedIds.length >= 1
                            : assignedIds.length === limit;
                          return (
                            <div
                              key={ev.id}
                              className={`overflow-hidden rounded-2xl border transition ${
                                isSelected
                                  ? 'border-[#10E86B]/55 bg-[#10E86B]/[0.05]'
                                  : 'border-white/10 bg-white/[0.02]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleEventCard(ev.title)}
                                className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
                              >
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                                      isSelected
                                        ? 'border-[#10E86B] bg-[#10E86B] text-black'
                                        : 'border-white/30'
                                    }`}
                                  >
                                    {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                                  </span>
                                  {getEventLogoUrl(ev.slug, ev.title) && (
                                    <img
                                      src={getEventLogoUrl(ev.slug, ev.title)!}
                                      alt=""
                                      className="h-9 w-9 shrink-0 rounded-lg border border-white/12 bg-black/70 object-contain p-0.5"
                                    />
                                  )}
                                  <div>
                                    <div className="font-display text-sm font-bold tracking-wider text-white sm:text-base">
                                      {ev.title}
                                    </div>
                                    <div className="text-[11px] text-[#98a69e]">
                                      {ev.category} • {ev.timing} • {ev.venue}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="rounded-full border border-white/12 bg-black/50 px-2.5 py-1 font-mono-tech text-[10px] text-[#dce5e0]">
                                    {flexible ? `1–${limit} flexible` : `Exact ${limit}`}
                                  </span>
                                  {isSelected && (
                                    <span
                                      className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-semibold ${
                                        exactMet
                                          ? 'bg-[#10E86B]/20 text-[#10E86B]'
                                          : 'bg-[#C9A44C]/22 text-[#f0d899]'
                                      }`}
                                    >
                                      {assignedIds.length}/{limit} picked
                                    </span>
                                  )}
                                </div>
                              </button>

                              {/* Per-Event Members Picker Drawer */}
                              {isSelected && (
                                <div className="border-t border-white/10 bg-black/45 px-4 py-3.5 sm:px-5">
                                  <div className="font-mono-tech mb-2.5 text-[10px] uppercase tracking-[0.16em] text-[#10E86B]">
                                    {flexible
                                      ? `Choose 1 to ${limit} Members for ${ev.title} (flexible)`
                                      : `Select Exactly ${limit} Member${limit > 1 ? 's' : ''} for ${ev.title}`}
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {validParticipants.map((p) => {
                                      const picked = assignedIds.includes(p.id);
                                      const memberEventCount = getMemberAssignedEvents(p.id).length;
                                      const atMaxEvents =
                                        !picked && memberEventCount >= MAX_EVENTS_PER_PARTICIPANT;
                                      const clashTitle = !picked
                                        ? findMemberClash(ev.title, p.id)
                                        : null;
                                      return (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() =>
                                            toggleMemberForEvent(ev.title, p.id, limit)
                                          }
                                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                                            picked
                                              ? 'border-[#10E86B] bg-[#10E86B]/20 text-white'
                                              : atMaxEvents
                                              ? 'border-red-400/40 bg-red-500/[0.08] text-red-200 hover:border-red-400'
                                              : clashTitle
                                              ? 'border-[#C9A44C]/40 bg-[#C9A44C]/[0.07] text-[#e7cf8e] hover:border-[#C9A44C]'
                                              : 'border-white/12 bg-white/[0.04] text-[#b8c4be] hover:border-white/30'
                                          }`}
                                        >
                                          <span
                                            className={`h-2 w-2 rounded-full ${
                                              picked
                                                ? 'bg-[#10E86B]'
                                                : atMaxEvents
                                                ? 'bg-red-400'
                                                : clashTitle
                                                ? 'bg-[#C9A44C]'
                                                : 'bg-white/25'
                                            }`}
                                          />
                                          <span className="font-semibold">{p.name}</span>
                                          <span className="text-[10px] opacity-75">
                                            ({p.class_name})
                                          </span>
                                          {atMaxEvents && (
                                            <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase text-red-300">
                                              Max {MAX_EVENTS_PER_PARTICIPANT}/{MAX_EVENTS_PER_PARTICIPANT}
                                            </span>
                                          )}
                                          {!atMaxEvents && clashTitle && (
                                            <span className="rounded bg-[#C9A44C]/20 px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase text-[#C9A44C]">
                                              Clash: {clashTitle}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ══════════════════════════════════════════════
                      STEP 3: REAL-TIME LOT NAME SELECTION (PASS ID)
                  ══════════════════════════════════════════════ */}
                  {step === 3 && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-syne text-lg font-bold text-white">
                            3. Choose Your Team Name (Pass ID)
                          </h3>
                          <p className="text-xs text-[#9aa3b8]">
                            Pick one available team name for your team. This team name will be your official Registration / Pass ID shown in your confirmation email. Once another user selects a name, it becomes <strong className="text-[#C9A44C]">Unavailable</strong>, and once submitted it is removed completely.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => fetchLots(true)}
                          disabled={lotsLoading}
                          className="shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#dce5e0] transition hover:border-[#10E86B]/50 hover:text-white disabled:opacity-50"
                        >
                          {lotsLoading ? 'Refreshing...' : 'Refresh'}
                        </button>
                      </div>

                      {selectedLot && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#10E86B]/45 bg-[#10E86B]/10 px-4 py-3 text-xs">
                          <span className="text-[#d6e8dc]">
                            Reserved for your team:{' '}
                            <strong className="font-display text-sm tracking-wider text-[#10E86B]">
                              {selectedLot}
                            </strong>
                          </span>
                          <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#10E86B]">
                            Selected ✓
                          </span>
                        </div>
                      )}

                      {lotsLoading && lots.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-black/45 py-12 text-xs text-[#9aa3b8]">
                          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#10E86B]/20 border-t-[#10E86B]" />
                          Loading available team names...
                        </div>
                      ) : lots.length === 0 ? (
                        <div className="rounded-2xl border border-red-500/35 bg-red-950/30 p-6 text-center text-sm text-red-200">
                          {lotsError
                            ? `${lotsError}`
                            : 'All team names have already been claimed. Please contact the event coordinators.'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                          {lots.map((lot) => {
                            const isMine =
                              lot.status === 'selected_by_me' ||
                              selectedLot.toLowerCase() === lot.name.toLowerCase();
                            const isUnavailable = lot.status === 'unavailable' && !isMine;
                            const isBusy = lotBusyName === lot.name;
                            return (
                              <button
                                key={lot.name}
                                type="button"
                                disabled={isUnavailable || Boolean(lotBusyName)}
                                onClick={() => handleSelectLot(lot)}
                                className={`group relative flex flex-col items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                                  isMine
                                    ? 'border-[#10E86B] bg-[#10E86B]/20 text-white shadow-[0_0_24px_-8px_rgba(16,232,107,0.65)]'
                                    : isUnavailable
                                    ? 'cursor-not-allowed border-[#C9A44C]/30 bg-[#C9A44C]/[0.06] text-[#98a69e] opacity-65'
                                    : 'border-white/12 bg-black/55 text-[#e6eee9] hover:border-[#10E86B]/60 hover:bg-[#10E86B]/[0.08]'
                                }`}
                              >
                                <span className="font-display text-sm font-bold tracking-wider">
                                  {lot.name}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.14em] ${
                                    isMine
                                      ? 'bg-[#10E86B]/25 text-[#10E86B]'
                                      : isUnavailable
                                      ? 'bg-[#C9A44C]/20 text-[#C9A44C]'
                                      : 'bg-white/[0.06] text-[#98a69e] group-hover:text-[#10E86B]'
                                  }`}
                                >
                                  {isBusy
                                    ? 'Checking...'
                                    : isMine
                                    ? 'Selected'
                                    : isUnavailable
                                    ? 'Unavailable'
                                    : 'Available'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ══════════════════════════════════════════════
                      STEP 4: TOTAL COUNT & FOOD SELECTION (VEG/NON-VEG)
                  ══════════════════════════════════════════════ */}
                  {step === 4 && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-syne text-lg font-bold text-white">
                          4. Total Participants &amp; Food Preference
                        </h3>
                        <p className="text-xs text-[#9aa3b8]">
                          Review your total headcount and confirm Veg / Non-Veg selection for every participant and staff member. <strong className="text-[#10E86B]">Staff food is FREE (₹0).</strong>
                        </p>
                      </div>

                      {/* Headcount Summary Cards */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-2xl border border-[#10E86B]/35 bg-[#10E86B]/[0.06] p-4 text-center">
                          <div className="font-display text-3xl font-black text-white">
                            {totalParticipants}
                          </div>
                          <div className="font-mono-tech mt-1 text-[9px] uppercase tracking-[0.18em] text-[#10E86B]">
                            Student Count
                          </div>
                        </div>
                        <div className="rounded-2xl border border-[#C9A44C]/35 bg-[#C9A44C]/[0.06] p-4 text-center">
                          <div className="font-display text-3xl font-black text-white">
                            {staffAttending ? 1 : 0}
                          </div>
                          <div className="font-mono-tech mt-1 text-[9px] uppercase tracking-[0.18em] text-[#C9A44C]">
                            {staffAttending ? 'Staff (Free Food)' : 'No Staff'}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-center">
                          <div className="font-display text-3xl font-black text-[#10E86B]">
                            {totalVeg}
                          </div>
                          <div className="font-mono-tech mt-1 text-[9px] uppercase tracking-[0.18em] text-[#98a69e]">
                            Total Veg Meals
                          </div>
                        </div>
                        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-center">
                          <div className="font-display text-3xl font-black text-[#C9A44C]">
                            {totalNonVeg}
                          </div>
                          <div className="font-mono-tech mt-1 text-[9px] uppercase tracking-[0.18em] text-[#98a69e]">
                            Total Non-Veg
                          </div>
                        </div>
                      </div>

                      {/* Staff Food Selector (only when staff is accompanying; Veg/Non-Veg with NO default) */}
                      {staffAttending === true && (
                        <div className="rounded-2xl border border-[#C9A44C]/35 bg-black/50 p-4 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="inline-flex items-center gap-2 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C9A44C]">
                                <Utensils className="h-3.5 w-3.5" />
                                Staff Food • FREE (₹0)
                              </div>
                              <div className="mt-1 text-sm font-bold text-white">
                                {staffName} ({staffPhone})
                              </div>
                            </div>
                            <div className="flex gap-1.5 rounded-xl border border-white/12 bg-black/70 p-1">
                              {(
                                [
                                  { k: 'veg', label: 'Veg' },
                                  { k: 'non_veg', label: 'Non-Veg' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.k}
                                  type="button"
                                  onClick={() => setStaffFood(opt.k)}
                                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                                    staffFood === opt.k
                                      ? opt.k === 'veg'
                                        ? 'bg-[#10E86B] text-black'
                                        : 'bg-[#C9A44C] text-black'
                                      : 'text-[#98a69e] hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Student-by-Student Food Toggle */}
                      <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-4 sm:p-5">
                        <div className="mb-3 flex items-center justify-between text-xs">
                          <span className="font-syne font-bold text-white">
                            Student Food Breakdown
                          </span>
                          <span className="font-mono-tech text-[#98a69e]">
                            Veg: {studentVeg} • Non-Veg: {studentNonVeg}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {participants.map((p, idx) => (
                            <div
                              key={p.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/45 px-3.5 py-2.5"
                            >
                              <div className="text-xs sm:text-sm">
                                <span className="font-mono-tech mr-2 text-[#98a69e]">
                                  0{idx + 1}
                                </span>
                                <span className="font-semibold text-white">{p.name}</span>{' '}
                                <span className="text-xs text-[#98a69e]">
                                  ({p.class_name})
                                </span>
                              </div>
                              <div className="flex gap-1.5 rounded-lg border border-white/12 bg-black/70 p-0.5">
                                <button
                                  type="button"
                                  onClick={() => updateParticipant(p.id, { food: 'veg' })}
                                  className={`rounded-md px-3 py-1 text-[11px] font-semibold transition ${
                                    p.food === 'veg'
                                      ? 'bg-[#10E86B] text-black'
                                      : 'text-[#98a69e] hover:text-white'
                                  }`}
                                >
                                  Veg
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateParticipant(p.id, { food: 'non_veg' })
                                  }
                                  className={`rounded-md px-3 py-1 text-[11px] font-semibold transition ${
                                    p.food === 'non_veg'
                                      ? 'bg-[#C9A44C] text-black'
                                      : 'text-[#98a69e] hover:text-white'
                                  }`}
                                >
                                  Non-Veg
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ══════════════════════════════════════════════
                      STEP 5: AMOUNT CALCULATION, QR & SCREENSHOT
                  ══════════════════════════════════════════════ */}
                  {step === 5 && (
                    <div className="grid gap-5 lg:grid-cols-12">
                      {/* Left: Itemized Fee Summary + Screenshot Upload */}
                      <div className="space-y-4 lg:col-span-7">
                        <div>
                          <h3 className="font-syne text-lg font-bold text-white">
                            5. Payment &amp; Confirmation
                          </h3>
                          <p className="text-xs text-[#9aa3b8]">
                            Calculated automatically from your {totalParticipants} student participant{totalParticipants > 1 ? 's' : ''}. Staff food &amp; entry are FREE.
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[#10E86B]/35 bg-black/60 p-4 sm:p-5">
                          <div className="space-y-2.5 text-sm">
                            <div className="flex items-center justify-between text-[#d0dad4]">
                              <span>
                                Student Fee ({totalParticipants} × ₹{feePerStudent})
                              </span>
                              <span className="font-mono-tech font-semibold text-white">
                                ₹{totalAmount}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[#d0dad4]">
                              <span>
                                Staff Coordinator Food (
                                {!staffAttending
                                  ? 'No staff'
                                  : effectiveStaffFood === 'none'
                                  ? 'Not needed'
                                  : effectiveStaffFood === 'veg'
                                  ? 'Veg'
                                  : 'Non-Veg'}
                                )
                              </span>
                              <span className="font-mono-tech text-xs font-bold text-[#10E86B]">
                                {staffAttending ? 'FREE (₹0)' : '—'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between border-t border-white/10 pt-3">
                              <span className="font-display text-sm font-bold uppercase tracking-wider text-white">
                                Total Payable
                              </span>
                              <span className="font-display text-2xl font-black text-[#10E86B] sm:text-3xl">
                                ₹{totalAmount}
                              </span>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3 font-mono-tech text-[10px] text-[#98a69e]">
                            <span className="text-[#10E86B] font-semibold">
                              Team Name / Pass ID: {selectedLot}
                            </span>
                            <span>•</span>
                            <span>Events: {selectedEventTitles.length}</span>
                            <span>•</span>
                            <span>Total Veg: {totalVeg}</span>
                            <span>•</span>
                            <span>Total Non-Veg: {totalNonVeg}</span>
                          </div>
                        </div>

                        <div>
                          <label className={labelCls}>UPI Transaction / UTR ID *</label>
                          <input
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            placeholder="e.g. 435612345678"
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className={labelCls}>
                            Payment Proof Screenshot * (stored as base64)
                          </label>
                          {proofBase64 ? (
                            <div className="relative overflow-hidden rounded-2xl border border-[#10E86B]/45 bg-black/60 p-2.5">
                              <img
                                src={proofBase64}
                                alt="Payment proof preview"
                                className="max-h-44 w-full rounded-xl object-contain"
                              />
                              <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[#98a69e]">
                                <span>Ready • {formatBase64SizeKb(proofBase64)}</span>
                                <button
                                  type="button"
                                  onClick={() => setProofBase64('')}
                                  className="inline-flex items-center gap-1 text-[#C9A44C] hover:underline"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.025] px-4 py-6 text-center transition hover:border-[#10E86B]/55 hover:bg-[#10E86B]/[0.05]">
                              <ImagePlus className="h-6 w-6 text-[#10E86B]" />
                              <span className="text-xs font-medium text-white">
                                {compressing
                                  ? 'Processing image...'
                                  : `Upload Payment Screenshot for ₹${totalAmount}`}
                              </span>
                              <span className="text-[10px] text-[#98a69e]">
                                JPG, PNG, or WebP (auto-compressed &amp; saved as base64 in Firebase)
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleProofUpload}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>

                      {/* Right: Payment QR Scanner Card */}
                      <div className="flex flex-col justify-center rounded-2xl border border-[#10E86B]/30 bg-black/65 p-5 text-center lg:col-span-5">
                        <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10E86B]">
                          Scan &amp; Pay ₹{totalAmount}
                        </div>

                        {config.registration.paymentQrBase64 ? (
                          <div className="mx-auto mt-4 w-fit overflow-hidden rounded-2xl border border-white/15 bg-white p-2.5 shadow-[0_0_28px_-8px_rgba(16,232,107,0.45)]">
                            <img
                              src={config.registration.paymentQrBase64}
                              alt="Payment QR Scanner"
                              className="h-44 w-44 object-contain sm:h-48 sm:w-48"
                            />
                          </div>
                        ) : (
                          <div className="mx-auto mt-4 flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-4 text-center text-xs text-[#98a69e]">
                            <QrCode className="h-8 w-8 text-[#10E86B]/60" />
                            <span>QR code will appear once uploaded by admin</span>
                          </div>
                        )}

                        {config.registration.upiId && (
                          <button
                            type="button"
                            onClick={copyUpi}
                            className="mx-auto mt-3 inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 font-mono-tech text-[11px] text-white hover:border-[#10E86B]/45"
                          >
                            <span>{config.registration.upiId}</span>
                            <Copy className="h-3 w-3 text-[#10E86B]" />
                          </button>
                        )}

                        <p className="mt-3 text-[11px] leading-relaxed text-[#98a69e]">
                          {config.registration.paymentNote ||
                            `Pay ₹${totalAmount} and upload your payment screenshot to complete registration.`}
                        </p>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Always-visible error strip above sticky footer */}
            {!confirmation && error && (
              <div
                role="alert"
                className="shrink-0 flex items-center gap-2.5 border-t border-red-500/50 bg-red-950/90 px-4 py-2.5 text-xs font-medium text-red-100 sm:px-7"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  onClick={() => setError('')}
                  aria-label="Dismiss error"
                  className="text-red-300/70 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Sticky Footer Navigation */}
            {!confirmation && (
              <div className="shrink-0 flex items-center justify-between gap-3 border-t border-white/10 bg-[#040705]/95 px-4 py-3.5 backdrop-blur-xl sm:px-7">
                <div className="flex items-center gap-3">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back
                    </button>
                  ) : (
                    <span className="font-mono-tech hidden text-[10px] uppercase tracking-[0.16em] text-[#98a69e] sm:inline">
                      ₹{feePerStudent} / Student • Staff Food Free
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono-tech text-xs font-semibold text-[#10E86B]">
                    ₹{totalAmount} ({totalParticipants})
                  </span>
                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110"
                      style={{
                        background: 'linear-gradient(120deg, #10E86B, #C9A44C)',
                      }}
                    >
                      Next
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      form="techsys-reg-form"
                      disabled={submitting || compressing}
                      className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110 disabled:opacity-55"
                      style={{
                        background: 'linear-gradient(120deg, #10E86B, #4ADE80, #C9A44C)',
                        boxShadow: '0 0 24px -8px #10E86B',
                      }}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {submitting ? 'Submitting...' : `Submit ₹${totalAmount}`}
                    </button>
                  )}
                </div>
              </div>
            )}
            {/* Unassigned Participants Warning Overlay */}
            <AnimatePresence>
              {unassignedWarning && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
                  onClick={() => setUnassignedWarning(null)}
                >
                  <motion.div
                    initial={{ scale: 0.94, opacity: 0, y: 12 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.94, opacity: 0, y: 12 }}
                    onClick={(e) => e.stopPropagation()}
                    className="glass-panel-strong w-full max-w-md rounded-2xl border border-[#C9A44C]/55 p-6 shadow-2xl"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C9A44C]/45 bg-[#C9A44C]/15 text-[#C9A44C]">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-syne text-base font-bold text-white">
                          Unassigned Participant{unassignedWarning.length > 1 ? 's' : ''} Found
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#b8c4be]">
                          These students are not selected in any event. Do you approve removing only them from your registration list and continuing?
                        </p>
                      </div>
                    </div>

                    <ul className="mt-4 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-black/60 p-3 text-xs">
                      {unassignedWarning.map((p) => (
                        <li key={p.id} className="flex items-center justify-between text-[#f0d899]">
                          <span className="font-semibold">{p.name}</span>
                          <span className="text-[11px] text-[#98a69e]">{p.class_name}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setUnassignedWarning(null)}
                        className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        Go Back &amp; Assign
                      </button>
                      <button
                        type="button"
                        onClick={handleApproveRemoveUnassigned}
                        className="rounded-xl px-4 py-2 text-xs font-bold text-black hover:brightness-110"
                        style={{ background: 'linear-gradient(120deg, #C9A44C, #10E86B)' }}
                      >
                        Remove &amp; Continue
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
