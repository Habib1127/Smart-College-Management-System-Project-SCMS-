import React, { useEffect, useState } from "react";
import {
  Award,
  Building2,
  Clock,
  FileText,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  Save,
  UserCheck,
} from "lucide-react";
import { useCms } from "@/src/context/CmsContext";
import { Button } from "@/src/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/Card";
import { StatusTag } from "@/src/components/ui/Badge";
import { PasswordInput } from "@/src/components/ui/PasswordInput";

/**
 * AdminProfileView
 * ----------------
 * Shared Profile & Security view for Department Admins (Admission, Accounts, Exam Control, Academic).
 * Provides detailed office identity information, editable duty & contact details, and password updates.
 */
export function AdminProfileView() {
  const { currentUser, activeAdminAccount, updateMyProfile, changePassword, pushToast } = useCms();

  const [fullName, setFullName] = useState(activeAdminAccount?.fullName || currentUser?.name || "");
  const [phone, setPhone] = useState(activeAdminAccount?.phone || "");
  const [email, setEmail] = useState(activeAdminAccount?.email || "");
  const [officeRoom, setOfficeRoom] = useState(activeAdminAccount?.officeRoom || "");
  const [officeHours, setOfficeHours] = useState(activeAdminAccount?.officeHours || "");
  const [emergencyContact, setEmergencyContact] = useState(activeAdminAccount?.emergencyContact || "");
  const [qualification, setQualification] = useState(activeAdminAccount?.qualification || "");
  const [address, setAddress] = useState(activeAdminAccount?.address || "");
  const [bio, setBio] = useState(activeAdminAccount?.bio || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currPass, setCurrPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    if (!activeAdminAccount) return;
    setFullName(activeAdminAccount.fullName || "");
    setPhone(activeAdminAccount.phone || "");
    setEmail(activeAdminAccount.email || "");
    setOfficeRoom(activeAdminAccount.officeRoom || "");
    setOfficeHours(activeAdminAccount.officeHours || "");
    setEmergencyContact(activeAdminAccount.emergencyContact || "");
    setQualification(activeAdminAccount.qualification || "");
    setAddress(activeAdminAccount.address || "");
    setBio(activeAdminAccount.bio || "");
  }, [activeAdminAccount]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      pushToast("error", "Full name required");
      return;
    }
    setSavingProfile(true);
    await updateMyProfile({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      officeRoom: officeRoom.trim(),
      officeHours: officeHours.trim(),
      emergencyContact: emergencyContact.trim(),
      qualification: qualification.trim(),
      address: address.trim(),
      bio: bio.trim(),
    });
    setSavingProfile(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      pushToast("error", "Password too short", "New password must be at least 6 characters.");
      return;
    }
    if (newPass !== confirmPass) {
      pushToast("error", "Password mismatch", "Confirm password does not match.");
      return;
    }
    setChangingPass(true);
    const ok = await changePassword(currPass, newPass);
    setChangingPass(false);
    if (ok) {
      setCurrPass("");
      setNewPass("");
      setConfirmPass("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="index-tab">Account & Security</div>
        <h1 className="font-display text-[28px] sm:text-[30px] font-bold text-[#16233F] dark:text-[#F1F5F9] mt-1">
          My Office Profile & Security
        </h1>
        <p className="text-[13.5px] text-[#5B6478] dark:text-[#94A3B8] mt-1">
          Manage your official profile details, desk schedule, emergency contact, and login credentials.
        </p>
      </div>

      {/* Identity Overview Card */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#16233F] border-2 border-[#B8892B] text-[#E9CE8E] font-display text-[20px] font-bold flex items-center justify-center shrink-0">
                {currentUser?.avatarInitials || "AD"}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[20px] font-bold text-[#16233F] dark:text-[#F1F5F9]">
                    {activeAdminAccount?.fullName || currentUser?.name}
                  </h2>
                  <StatusTag tone="green">{activeAdminAccount?.status || "Active"}</StatusTag>
                </div>
                <p className="text-[13px] text-[#5B6478] dark:text-[#94A3B8] mt-0.5 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#B8892B]" />
                    {activeAdminAccount?.department || currentUser?.adminDepartment || "Office Admin"}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-[#1D5E3A]" />
                    {activeAdminAccount?.designation || currentUser?.designation || "Department Officer"}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[12.5px] bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#E2DBC8] dark:border-[#253452] rounded-[4px] px-4 py-2.5">
              <div>
                <div className="text-[#5B6478] dark:text-[#94A3B8]">Login ID</div>
                <div className="font-mono font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {activeAdminAccount?.adminId || currentUser?.userId}
                </div>
              </div>
              <div>
                <div className="text-[#5B6478] dark:text-[#94A3B8]">Employee ID</div>
                <div className="font-mono font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {activeAdminAccount?.employeeId || "—"}
                </div>
              </div>
              <div>
                <div className="text-[#5B6478] dark:text-[#94A3B8]">Joined On</div>
                <div className="font-mono font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {activeAdminAccount?.createdAt || "—"}
                </div>
              </div>
              <div>
                <div className="text-[#5B6478] dark:text-[#94A3B8]">Approved By</div>
                <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9]">
                  {activeAdminAccount?.approvedBy || "Institution Chief"}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#ECE7D9] dark:border-[#1E2C47] text-[12.5px]">
            <div className="bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#253452] rounded-[4px] px-3 py-2.5">
              <div className="text-[#5B6478] dark:text-[#94A3B8] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B8892B]" /> Office Desk / Room
              </div>
              <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
                {activeAdminAccount?.officeRoom || "Not assigned yet"}
              </div>
            </div>
            <div className="bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#253452] rounded-[4px] px-3 py-2.5">
              <div className="text-[#5B6478] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B8892B]" /> Office Duty Hours
              </div>
              <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
                {activeAdminAccount?.officeHours || "Sun – Thu · 9:00 AM – 4:00 PM"}
              </div>
            </div>
            <div className="bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#253452] rounded-[4px] px-3 py-2.5">
              <div className="text-[#5B6478] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#B8892B]" /> Qualification
              </div>
              <div className="font-semibold text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
                {activeAdminAccount?.qualification || "Add qualification below"}
              </div>
            </div>
            <div className="bg-[#FAF8F3] dark:bg-[#0E1729] border border-[#ECE7D9] dark:border-[#253452] rounded-[4px] px-3 py-2.5">
              <div className="text-[#5B6478] dark:text-[#94A3B8] flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5 text-[#B8892B]" /> Emergency Contact
              </div>
              <div className="font-mono font-semibold text-[#16233F] dark:text-[#F1F5F9] mt-0.5">
                {activeAdminAccount?.emergencyContact || "Not added"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Detailed Profile Information Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Detailed Office Profile & Contact Information</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#8A6216]" /> Primary Phone
                    </span>
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 01712-000000"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#8A6216]" /> Official Email
                    </span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="office@college.edu"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-[#8A6216]" /> Emergency Contact
                    </span>
                  </label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="e.g. 01811-000000 (Family / Desk)"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#8A6216]" /> Office Room / Desk Location
                    </span>
                  </label>
                  <input
                    type="text"
                    value={officeRoom}
                    onChange={(e) => setOfficeRoom(e.target.value)}
                    placeholder="e.g. Admin Building · Room 203"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#8A6216]" /> Office Duty Hours
                    </span>
                  </label>
                  <input
                    type="text"
                    value={officeHours}
                    onChange={(e) => setOfficeHours(e.target.value)}
                    placeholder="e.g. Sun – Thu · 9:00 AM – 4:00 PM"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#8A6216]" /> Academic Qualification
                    </span>
                  </label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. MBA / M.Sc. in Administration"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                    Residential / Office Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Dhanmondi, Dhaka-1207"
                    className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#8A6216]" /> Role Summary & Desk Responsibilities
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe key responsibilities, counter hours, or verification desk notes..."
                  className="w-full px-3 py-2 rounded-[4px] border border-[#DFD8C6] dark:border-[#253452] bg-white dark:bg-[#0E1729] text-[13.5px]"
                />
              </div>

              <Button type="submit" variant="gold" disabled={savingProfile}>
                <Save className="w-4 h-4" />
                {savingProfile ? "Saving..." : "Save Profile Changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password Security Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#B8892B]" />
              Change Portal Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                  Current Password
                </label>
                <PasswordInput
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  placeholder="Enter current password"
                  required
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                  New Password
                </label>
                <PasswordInput
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold mb-1 text-[#16233F] dark:text-[#E2E8F0]">
                  Confirm New Password
                </label>
                <PasswordInput
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Re-enter new password"
                  required
                />
              </div>
              <Button type="submit" variant="primary" className="w-full" disabled={changingPass}>
                <KeyRound className="w-4 h-4" />
                {changingPass ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
