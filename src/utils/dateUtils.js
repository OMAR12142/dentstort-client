export const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);

  // Check if date is valid
  if (isNaN(dob.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();

  // Adjust if birthday hasn't occurred yet this year
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }

  return age >= 0 ? age : 0; // Prevent negative ages for future dates
};

/**
 * Format a Date or YYYY-MM-DD / ISO timestamp into local YYYY-MM-DD without UTC drift.
 */
export const toLocalDateString = (dateInput = new Date()) => {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
    return dateInput.substring(0, 10);
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};

/**
 * Parse a YYYY-MM-DD or Date into local midnight (00:00:00) without UTC off-by-one shift.
 */
export const parseLocalDate = (dateInput) => {
  if (dateInput instanceof Date) {
    return new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate());
  }
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
    const [y, m, d] = dateInput.substring(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return new Date();
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
};

/**
 * Return a YYYY-MM-DD string shifted by deltaDays in local calendar time.
 */
export const shiftLocalDate = (dateInput, deltaDays) => {
  const local = parseLocalDate(dateInput);
  local.setDate(local.getDate() + deltaDays);
  return toLocalDateString(local);
};
