import { requireUser } from "@/lib/auth";
import { WEEKDAYS } from "@/lib/time";
import { Flash, PageHeader } from "@/components/ui";
import { changePassword } from "../../actions";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  return (
    <div className="max-w-xl">
      <Flash sp={sp} />
      <PageHeader title="My profile" />
      <div className="card mb-4 text-sm">
        <dl className="grid grid-cols-3 gap-y-1">
          <dt className="text-slate-500">Employee code</dt><dd className="col-span-2">{u.empCode}</dd>
          <dt className="text-slate-500">Email</dt><dd className="col-span-2">{u.email}</dd>
          <dt className="text-slate-500">Department</dt><dd className="col-span-2">{u.department.name}</dd>
          <dt className="text-slate-500">Designation</dt><dd className="col-span-2">{u.designation}</dd>
          <dt className="text-slate-500">Roles</dt><dd className="col-span-2">{u.roles.join(", ")}</dd>
          <dt className="text-slate-500">Eligibility</dt><dd className="col-span-2">{[u.eligibleWorking && "Working level", u.eligibleInCharge && "Shift In-charge"].filter(Boolean).join(", ") || "—"}</dd>
          <dt className="text-slate-500">Weekly off</dt><dd className="col-span-2">{u.weeklyOff == null ? "Rotational" : WEEKDAYS[u.weeklyOff]}</dd>
        </dl>
      </div>
      <form action={changePassword} className="card space-y-2">
        <div className="card-title">Change password</div>
        <input className="input" type="password" name="current" placeholder="Current password" required />
        <input className="input" type="password" name="next" placeholder="New password (min 10 characters)" required minLength={10} />
        <button className="btn">Change password</button>
      </form>
    </div>
  );
}
