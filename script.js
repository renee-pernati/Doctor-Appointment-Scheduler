/*
    Doctor Appointment Scheduler JavaScript
    This file powers all dynamic behavior with vanilla ES6 JavaScript only.
    It renders doctors, validates forms, books appointments, persists localStorage data,
    updates dashboards, prevents duplicate slots, and simulates reminders.
*/

// Doctor data is kept in one array so cards, filters, booking selects, and dashboards share the same source.
const doctors = [
    { id: "DOC-101", name: "Dr. Anika Rao", initials: "AR", specialization: "Cardiology", experience: "12 years", location: "Hyderabad", availability: "Mon - Fri", rating: 4.9 },
    { id: "DOC-102", name: "Dr. Sameer Khan", initials: "SK", specialization: "Dermatology", experience: "9 years", location: "Bengaluru", availability: "Tue - Sat", rating: 4.8 },
    { id: "DOC-103", name: "Dr. Meera Iyer", initials: "MI", specialization: "Pediatrics", experience: "14 years", location: "Chennai", availability: "Mon - Sat", rating: 4.9 },
    { id: "DOC-104", name: "Dr. Vikram Singh", initials: "VS", specialization: "Orthopedics", experience: "16 years", location: "Delhi", availability: "Mon - Thu", rating: 4.7 },
    { id: "DOC-105", name: "Dr. Nisha Patel", initials: "NP", specialization: "Neurology", experience: "11 years", location: "Mumbai", availability: "Wed - Sun", rating: 4.8 },
    { id: "DOC-106", name: "Dr. Arjun Menon", initials: "AM", specialization: "General Medicine", experience: "10 years", location: "Kochi", availability: "Mon - Fri", rating: 4.6 },
    { id: "DOC-107", name: "Dr. Kavya Sharma", initials: "KS", specialization: "Gynecology", experience: "13 years", location: "Pune", availability: "Tue - Sat", rating: 4.9 },
    { id: "DOC-108", name: "Dr. Rohan Das", initials: "RD", specialization: "ENT", experience: "8 years", location: "Kolkata", availability: "Mon - Sat", rating: 4.7 }
];

// Fixed clinic time slots from the project requirements.
const availableSlots = ["09:00 AM", "10:00 AM", "11:00 AM", "02:00 PM", "03:00 PM", "04:00 PM"];

// localStorage key is centralized so reads and writes always use the same browser storage record.
const STORAGE_KEY = "doctor-appointment-scheduler-appointments";

// Frequently used DOM elements are cached once for clean, readable functions.
const doctorsGrid = document.getElementById("doctorsGrid");
const doctorSearch = document.getElementById("doctorSearch");
const specializationFilter = document.getElementById("specializationFilter");
const locationFilter = document.getElementById("locationFilter");
const bookingForm = document.getElementById("bookingForm");
const bookingDoctor = document.getElementById("bookingDoctor");
const appointmentDate = document.getElementById("appointmentDate");
const appointmentSlot = document.getElementById("appointmentSlot");
const bookingStatus = document.getElementById("bookingStatus");
const appointmentList = document.getElementById("appointmentList");
const reminderList = document.getElementById("reminderList");
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
const backToTop = document.getElementById("backToTop");
const clearCancelled = document.getElementById("clearCancelled");
const simulateReminder = document.getElementById("simulateReminder");
const contactForm = document.getElementById("contactForm");
const contactStatus = document.getElementById("contactStatus");

// Date formatting helpers keep display text consistent across dashboards and reminders.
const today = new Date();
today.setHours(0, 0, 0, 0);
const todayISO = toISODate(today);

// App state starts with persisted appointments so refreshes do not lose bookings.
let appointments = loadAppointments();

/**
 * Converts a Date object to YYYY-MM-DD without timezone surprises.
 * This format matches the native date input value.
 */
function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/**
 * Reads appointments from localStorage.
 * localStorage persists appointments in the user's browser even after reopening index.html.
 */
function loadAppointments() {
    const storedAppointments = localStorage.getItem(STORAGE_KEY);
    if (!storedAppointments) {
        return [];
    }

    try {
        return JSON.parse(storedAppointments);
    } catch {
        localStorage.removeItem(STORAGE_KEY);
        return [];
    }
}

/**
 * Writes the current appointment array to localStorage after every create, cancel, or delete action.
 */
function saveAppointments() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
}

/**
 * Looks up a doctor by ID and returns a fallback object if old stored data references a removed doctor.
 */
function getDoctorById(doctorId) {
    return doctors.find((doctor) => doctor.id === doctorId) || {
        id: doctorId,
        name: "Unknown Doctor",
        initials: "UD",
        specialization: "General Medicine",
        experience: "N/A",
        location: "N/A",
        availability: "N/A",
        rating: 0
    };
}

/**
 * Builds select options from unique doctor values for instant filtering.
 */
function populateFilters() {
    const specializations = [...new Set(doctors.map((doctor) => doctor.specialization))].sort();
    const locations = [...new Set(doctors.map((doctor) => doctor.location))].sort();

    specializationFilter.innerHTML = `<option value="All">All Specializations</option>${specializations.map((item) => `<option value="${item}">${item}</option>`).join("")}`;
    locationFilter.innerHTML = `<option value="All">All Locations</option>${locations.map((item) => `<option value="${item}">${item}</option>`).join("")}`;
}

/**
 * Fills the booking doctor dropdown using the same doctor array displayed in the directory.
 */
function populateDoctorSelect() {
    bookingDoctor.innerHTML = `<option value="">Select doctor</option>${doctors.map((doctor) => `<option value="${doctor.id}">${doctor.name} - ${doctor.specialization}</option>`).join("")}`;
}

/**
 * Renders doctor cards.
 * Search and filter inputs call this function repeatedly so results update instantly.
 */
function renderDoctors() {
    const searchValue = doctorSearch.value.trim().toLowerCase();
    const selectedSpecialization = specializationFilter.value;
    const selectedLocation = locationFilter.value;

    const filteredDoctors = doctors.filter((doctor) => {
        const matchesSearch = doctor.name.toLowerCase().includes(searchValue);
        const matchesSpecialization = selectedSpecialization === "All" || doctor.specialization === selectedSpecialization;
        const matchesLocation = selectedLocation === "All" || doctor.location === selectedLocation;
        return matchesSearch && matchesSpecialization && matchesLocation;
    });

    if (!filteredDoctors.length) {
        doctorsGrid.innerHTML = `<div class="empty-state">No doctors match the selected filters.</div>`;
        return;
    }

    doctorsGrid.innerHTML = filteredDoctors.map((doctor) => `
        <article class="doctor-card reveal visible">
            <div class="doctor-card-header">
                <div class="doctor-avatar" aria-hidden="true">${doctor.initials}</div>
                <div>
                    <h3>${doctor.name}</h3>
                    <p class="specialty">${doctor.specialization}</p>
                </div>
            </div>
            <div class="doctor-details">
                <div><span>Experience</span><strong>${doctor.experience}</strong></div>
                <div><span>Location</span><strong>${doctor.location}</strong></div>
                <div><span>Availability</span><strong>${doctor.availability}</strong></div>
                <div><span>Rating</span><strong class="rating">★ ${doctor.rating}</strong></div>
            </div>
            <button class="btn btn-primary full-width book-doctor" type="button" data-doctor-id="${doctor.id}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2v3M17 2v3M4 8h16M6 22h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2Zm3-9h3v3H9z"/></svg>
                Book Appointment
            </button>
        </article>
    `).join("");
}

/**
 * Sets minimum date to today so patients cannot book appointments in the past.
 */
function configureDateInput() {
    appointmentDate.min = todayISO;
    if (!appointmentDate.value) {
        appointmentDate.value = todayISO;
    }
}

/**
 * Checks whether a doctor/date/slot is already booked and still active.
 * Cancelled appointments do not block the slot.
 */
function isSlotBooked(doctorId, date, slot) {
    return appointments.some((appointment) =>
        appointment.doctorId === doctorId &&
        appointment.date === date &&
        appointment.slot === slot &&
        appointment.status !== "Cancelled"
    );
}

/**
 * Rebuilds the time slot dropdown each time the selected doctor or date changes.
 * Booked slots are disabled to prevent duplicate bookings.
 */
function renderTimeSlots() {
    const selectedDoctor = bookingDoctor.value;
    const selectedDate = appointmentDate.value;

    appointmentSlot.innerHTML = `<option value="">Select time slot</option>`;

    availableSlots.forEach((slot) => {
        const option = document.createElement("option");
        option.value = slot;
        option.textContent = slot;

        if (selectedDoctor && selectedDate && isSlotBooked(selectedDoctor, selectedDate, slot)) {
            option.disabled = true;
            option.textContent = `${slot} - Booked`;
        }

        appointmentSlot.appendChild(option);
    });
}

/**
 * Shows field-level validation errors next to the relevant input.
 */
function setFieldError(field, message) {
    const label = field.closest("label");
    const errorMessage = label ? label.querySelector(".error-message") : null;
    if (errorMessage) {
        errorMessage.textContent = message;
    }
    field.setAttribute("aria-invalid", message ? "true" : "false");
}

/**
 * Clears validation messages inside a form before re-validating it.
 */
function clearFormErrors(form) {
    form.querySelectorAll(".error-message").forEach((message) => {
        message.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach((field) => {
        field.removeAttribute("aria-invalid");
    });
}

/**
 * Validates booking data and returns true only when every required field is acceptable.
 */
function validateBookingForm() {
    clearFormErrors(bookingForm);

    const patientName = document.getElementById("patientName");
    const patientEmail = document.getElementById("patientEmail");
    const patientPhone = document.getElementById("patientPhone");
    let isValid = true;

    if (patientName.value.trim().length < 3) {
        setFieldError(patientName, "Please enter at least 3 characters.");
        isValid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail.value.trim())) {
        setFieldError(patientEmail, "Please enter a valid email address.");
        isValid = false;
    }

    if (!/^\d{10}$/.test(patientPhone.value.trim())) {
        setFieldError(patientPhone, "Please enter a valid 10-digit phone number.");
        isValid = false;
    }

    if (!bookingDoctor.value) {
        setFieldError(bookingDoctor, "Please select a doctor.");
        isValid = false;
    }

    if (!appointmentDate.value || appointmentDate.value < todayISO) {
        setFieldError(appointmentDate, "Please select today or a future date.");
        isValid = false;
    }

    if (!appointmentSlot.value) {
        setFieldError(appointmentSlot, "Please select an available slot.");
        isValid = false;
    }

    if (bookingDoctor.value && appointmentDate.value && appointmentSlot.value && isSlotBooked(bookingDoctor.value, appointmentDate.value, appointmentSlot.value)) {
        setFieldError(appointmentSlot, "This slot was just booked. Choose another slot.");
        isValid = false;
    }

    return isValid;
}

/**
 * Creates a readable unique appointment ID using the current timestamp and random characters.
 */
function generateAppointmentId() {
    return `APT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/**
 * Handles booking form submission.
 * Valid data becomes an appointment object and is immediately persisted to localStorage.
 */
function handleBookingSubmit(event) {
    event.preventDefault();
    bookingStatus.textContent = "";
    bookingStatus.classList.remove("error");

    if (!validateBookingForm()) {
        bookingStatus.textContent = "Please correct the highlighted fields before confirming.";
        bookingStatus.classList.add("error");
        return;
    }

    const doctor = getDoctorById(bookingDoctor.value);
    const appointment = {
        id: generateAppointmentId(),
        patientName: document.getElementById("patientName").value.trim(),
        email: document.getElementById("patientEmail").value.trim(),
        phone: document.getElementById("patientPhone").value.trim(),
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialization: doctor.specialization,
        location: doctor.location,
        date: appointmentDate.value,
        slot: appointmentSlot.value,
        status: "Confirmed",
        createdAt: new Date().toISOString()
    };

    appointments.unshift(appointment);
    saveAppointments();
    bookingStatus.textContent = `Success! Appointment confirmed with ID ${appointment.id}.`;
    bookingForm.reset();
    configureDateInput();
    refreshApp();
}

/**
 * Determines whether an appointment belongs in upcoming, completed history, or cancelled display state.
 */
function getDisplayStatus(appointment) {
    if (appointment.status === "Cancelled") {
        return "Cancelled";
    }

    return appointment.date < todayISO ? "Completed" : "Confirmed";
}

/**
 * Formats YYYY-MM-DD into a friendly display date.
 */
function formatDate(dateValue) {
    return new Date(`${dateValue}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

/**
 * Renders the patient dashboard appointment cards with view, cancel, and delete actions.
 */
function renderPatientDashboard() {
    const total = appointments.length;
    const upcoming = appointments.filter((appointment) => appointment.status !== "Cancelled" && appointment.date >= todayISO).length;
    const history = appointments.filter((appointment) => appointment.status === "Cancelled" || appointment.date < todayISO).length;

    document.getElementById("patientTotal").textContent = total;
    document.getElementById("patientUpcoming").textContent = upcoming;
    document.getElementById("patientHistory").textContent = history;
    document.getElementById("appointmentCount").textContent = total;
    document.getElementById("upcomingCount").textContent = upcoming;

    if (!appointments.length) {
        appointmentList.innerHTML = `<div class="empty-state">No appointments yet. Book a consultation to see it here.</div>`;
        return;
    }

    appointmentList.innerHTML = appointments.map((appointment) => {
        const status = getDisplayStatus(appointment);
        return `
            <article class="appointment-card ${status === "Cancelled" ? "cancelled" : ""}">
                <div class="appointment-topline">
                    <div>
                        <h3>${appointment.doctorName}</h3>
                        <p>${appointment.specialization} consultation for ${appointment.patientName}</p>
                    </div>
                    <span class="badge ${status.toLowerCase()}">${status}</span>
                </div>
                <div class="appointment-meta">
                    <div><span>ID</span><strong>${appointment.id}</strong></div>
                    <div><span>Date</span><strong>${formatDate(appointment.date)}</strong></div>
                    <div><span>Time</span><strong>${appointment.slot}</strong></div>
                    <div><span>Location</span><strong>${appointment.location}</strong></div>
                </div>
                <div class="appointment-actions">
                    <button class="small-btn view-appointment" type="button" data-id="${appointment.id}">View</button>
                    <button class="small-btn cancel-appointment" type="button" data-id="${appointment.id}" ${status === "Cancelled" || status === "Completed" ? "disabled" : ""}>Cancel</button>
                    <button class="small-btn danger delete-appointment" type="button" data-id="${appointment.id}">Delete</button>
                </div>
            </article>
        `;
    }).join("");
}

/**
 * Reminder cards simulate appointment notifications for future confirmed visits.
 */
function renderReminders(customMessage = "") {
    const upcomingAppointments = appointments
        .filter((appointment) => appointment.status !== "Cancelled" && appointment.date >= todayISO)
        .slice(0, 4);

    if (!upcomingAppointments.length) {
        reminderList.innerHTML = `<div class="empty-state">No upcoming reminders. Confirm an appointment to generate reminders.</div>`;
        return;
    }

    reminderList.innerHTML = upcomingAppointments.map((appointment, index) => `
        <article class="reminder-card">
            <strong>${index === 0 && customMessage ? customMessage : "Appointment Reminder"}</strong>
            <p>${appointment.patientName}, your visit with ${appointment.doctorName} is scheduled for ${formatDate(appointment.date)} at ${appointment.slot}.</p>
        </article>
    `).join("");
}

/**
 * Handles patient dashboard buttons through event delegation.
 */
function handleAppointmentAction(event) {
    const button = event.target.closest("button[data-id]");
    if (!button) {
        return;
    }

    const appointmentId = button.dataset.id;
    const appointment = appointments.find((item) => item.id === appointmentId);
    if (!appointment) {
        return;
    }

    if (button.classList.contains("view-appointment")) {
        bookingStatus.textContent = `Viewing ${appointment.id}: ${appointment.patientName} with ${appointment.doctorName} on ${formatDate(appointment.date)} at ${appointment.slot}.`;
        bookingStatus.classList.remove("error");
        document.getElementById("booking").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (button.classList.contains("cancel-appointment")) {
        appointment.status = "Cancelled";
        saveAppointments();
        refreshApp();
    }

    if (button.classList.contains("delete-appointment")) {
        appointments = appointments.filter((item) => item.id !== appointmentId);
        saveAppointments();
        refreshApp();
    }
}

/**
 * Deletes cancelled appointments from localStorage while preserving confirmed and completed records.
 */
function deleteCancelledAppointments() {
    appointments = appointments.filter((appointment) => appointment.status !== "Cancelled");
    saveAppointments();
    refreshApp();
}

/**
 * Validates contact form fields and displays a friendly success message.
 */
function handleContactSubmit(event) {
    event.preventDefault();
    clearFormErrors(contactForm);
    contactStatus.textContent = "";
    contactStatus.classList.remove("error");

    const name = document.getElementById("contactName");
    const email = document.getElementById("contactEmail");
    const message = document.getElementById("contactMessage");
    let isValid = true;

    if (name.value.trim().length < 2) {
        setFieldError(name, "Please enter your name.");
        isValid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        setFieldError(email, "Please enter a valid email.");
        isValid = false;
    }

    if (message.value.trim().length < 10) {
        setFieldError(message, "Please enter at least 10 characters.");
        isValid = false;
    }

    if (!isValid) {
        contactStatus.textContent = "Please correct the highlighted contact fields.";
        contactStatus.classList.add("error");
        return;
    }

    contactStatus.textContent = "Thank you. Your message has been received by the care team.";
    contactForm.reset();
}

/**
 * Updates all appointment-dependent UI after state changes.
 */
function refreshApp() {
    renderTimeSlots();
    renderPatientDashboard();
    renderReminders();
}

/**
 * Scroll observer adds reveal animation classes only when each section enters the viewport.
 */
function setupScrollAnimations() {
    const revealItems = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.13 });

    revealItems.forEach((item) => observer.observe(item));
}

/**
 * Highlights the navigation link for the section currently in view.
 */
function setupActiveNavigation() {
    const sections = document.querySelectorAll("main section[id]");
    const navAnchors = document.querySelectorAll(".nav-links a");

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) {
                return;
            }

            navAnchors.forEach((anchor) => {
                anchor.classList.toggle("active", anchor.getAttribute("href") === `#${entry.target.id}`);
            });
        });
    }, { rootMargin: "-40% 0px -55% 0px" });

    sections.forEach((section) => observer.observe(section));
}

/**
 * Wires navigation, filters, forms, dashboard buttons, reminders, and back-to-top interactions.
 */
function bindEvents() {
    doctorSearch.addEventListener("input", renderDoctors);
    specializationFilter.addEventListener("change", renderDoctors);
    locationFilter.addEventListener("change", renderDoctors);
    bookingDoctor.addEventListener("change", renderTimeSlots);
    appointmentDate.addEventListener("change", renderTimeSlots);
    bookingForm.addEventListener("submit", handleBookingSubmit);
    appointmentList.addEventListener("click", handleAppointmentAction);
    clearCancelled.addEventListener("click", deleteCancelledAppointments);
    contactForm.addEventListener("submit", handleContactSubmit);

    simulateReminder.addEventListener("click", () => {
        renderReminders("Reminder simulated just now");
    });

    doctorsGrid.addEventListener("click", (event) => {
        const button = event.target.closest(".book-doctor");
        if (!button) {
            return;
        }

        bookingDoctor.value = button.dataset.doctorId;
        renderTimeSlots();
        document.getElementById("booking").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    navToggle.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("open");
        navToggle.classList.toggle("open", isOpen);
        navToggle.setAttribute("aria-expanded", String(isOpen));
        document.body.classList.toggle("menu-open", isOpen);
    });

    navLinks.addEventListener("click", (event) => {
        if (event.target.matches("a")) {
            navLinks.classList.remove("open");
            navToggle.classList.remove("open");
            navToggle.setAttribute("aria-expanded", "false");
            document.body.classList.remove("menu-open");
        }
    });

    backToTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    window.addEventListener("scroll", () => {
        backToTop.classList.toggle("visible", window.scrollY > 600);
    });
}

/**
 * Initializes the complete website after the DOM is ready.
 */
function init() {
    document.getElementById("currentYear").textContent = new Date().getFullYear();
    document.getElementById("doctorCount").textContent = doctors.length;
    populateFilters();
    populateDoctorSelect();
    configureDateInput();
    renderDoctors();
    refreshApp();
    bindEvents();
    setupScrollAnimations();
    setupActiveNavigation();
}

document.addEventListener("DOMContentLoaded", init);
