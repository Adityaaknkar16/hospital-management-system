/**
 * ICTHospital - Permission Catalogue and Default Role Mappings
 * Mirrors config/hospital_permissions.php
 */

const ROLES = {
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  ACCOUNTANT: 'accountant',
  RECEPTIONIST: 'receptionist',
  PHARMACIST: 'pharmacist',
  LABORATORIST: 'laboratorist',
};

const PERMISSIONS = [
  // Patients
  'patient_view',
  'patient_add',
  'patient_update',
  'patient_delete',
  'patient_medical_history',
  'patient_portal_access',
  'patient_bulk_add',

  // Appointments & OPD
  'appointment_view',
  'appointment_add',
  'appointment_update',
  'appointment_cancel',
  'appointment_calendar',
  'view_appointment_reports',
  'doctor_schedule',
  'consultation_view',
  'consultation_add',

  // Admissions, beds and wards
  'admission_view',
  'admission_add',
  'admission_discharge',
  'bed_view',
  'bed_allot',
  'bed_release',
  'ward_view',
  'ward_add',
  'ward_update',
  'ward_delete',

  // Clinical & Laboratory
  'prescription_view',
  'prescription_add',
  'prescription_update',
  'prescription_delete',
  'lab_test_view',
  'lab_test_add',
  'lab_test_update',
  'lab_test_delete',
  'diagnostic_report_view',
  'diagnostic_report_add',
  'operation_theatre_view',
  'operation_theatre_schedule',

  // Pharmacy
  'medicine_view',
  'medicine_add',
  'medicine_update',
  'medicine_delete',
  'pharmacy_sale',
  'pharmacy_stock_view',
  'view_pharmacy_reports',

  // Staff & Departments
  'doctor_view',
  'doctor_add',
  'doctor_update',
  'doctor_delete',
  'doctor_portal_access',
  'nurse_view',
  'nurse_add',
  'nurse_update',
  'nurse_delete',
  'staff_view',
  'staff_add',
  'staff_update',
  'staff_delete',
  'department_view',
  'department_add',
  'department_update',
  'department_delete',

  // Money & Accounting
  'payment_view',
  'payment_add',
  'payment_update',
  'payment_delete',
  'patient_deposit',
  'invoice_view',
  'invoice_print',
  'expense_view',
  'expense_add',
  'expense_update',
  'expense_delete',
  'payroll_view',
  'payroll_process',
  'view_payment_reports',
  'accounting',
  'service_view',
  'service_add',
  'service_update',
  'service_delete',
  'doctor_share_view',
  'doctor_share_approve',
  'cash_close',

  // System & Communications
  'send_sms_voice',
  'send_notification',
  'view_sms_voice_log_reports',
  'holidays_view',
  'holidays_add',
  'holidays_delete',
  'hospital_information_add',
  'branch_view',
  'branch_add',
  'branch_update',
  'branch_delete',
];

const DEFAULT_ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: PERMISSIONS,
  [ROLES.DOCTOR]: [
    'patient_view', 'patient_add', 'patient_update', 'patient_medical_history',
    'appointment_view', 'appointment_update', 'appointment_calendar',
    'admission_view', 'bed_view', 'ward_view',
    'prescription_view', 'prescription_add', 'prescription_update',
    'lab_test_view', 'lab_test_add', 'lab_test_update',
    'diagnostic_report_view', 'diagnostic_report_add',
    'medicine_view', 'doctor_view', 'department_view',
    'consultation_view', 'consultation_add', 'doctor_schedule',
    'doctor_share_view'
  ],
  [ROLES.NURSE]: [
    'patient_view', 'patient_medical_history',
    'appointment_view', 'appointment_update',
    'admission_view', 'admission_add', 'admission_discharge',
    'bed_view', 'bed_allot', 'bed_release', 'ward_view',
    'prescription_view', 'lab_test_view', 'lab_test_update',
    'medicine_view', 'nurse_view'
  ],
  [ROLES.RECEPTIONIST]: [
    'patient_view', 'patient_add', 'patient_update',
    'appointment_view', 'appointment_add', 'appointment_update', 'appointment_cancel', 'appointment_calendar',
    'admission_view', 'admission_add', 'admission_discharge',
    'bed_view', 'bed_allot', 'bed_release', 'ward_view',
    'doctor_view', 'department_view',
    'payment_view', 'payment_add', 'invoice_view', 'invoice_print',
    'service_view', 'cash_close', 'doctor_schedule', 'diagnostic_report_view'
  ],
  [ROLES.ACCOUNTANT]: [
    'patient_view', 'payment_view', 'payment_add', 'payment_update', 'patient_deposit',
    'invoice_view', 'invoice_print',
    'expense_view', 'expense_add', 'expense_update',
    'view_payment_reports', 'accounting', 'service_view', 'cash_close',
    'doctor_share_view', 'doctor_share_approve'
  ],
  [ROLES.PHARMACIST]: [
    'medicine_view', 'medicine_add', 'medicine_update',
    'pharmacy_sale', 'pharmacy_stock_view', 'view_pharmacy_reports',
    'prescription_view'
  ],
  [ROLES.LABORATORIST]: [
    'lab_test_view', 'lab_test_add', 'lab_test_update',
    'diagnostic_report_view', 'diagnostic_report_add'
  ],
};

module.exports = {
  ROLES,
  PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
};

