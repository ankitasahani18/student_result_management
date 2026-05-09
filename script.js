// --- DOM Elements ---
const resultForm = document.getElementById('result-form');
const resultBody = document.getElementById('resultBody');
const searchBar = document.getElementById('searchBar');
const filterGrade = document.getElementById('filterGrade');
const filterStatus = document.getElementById('filterStatus');
const addBtn = document.getElementById('addBtn');
const updateBtn = document.getElementById('updateBtn');
const themeToggle = document.getElementById('themeToggle');

// --- State Management ---
let currentEditRoll = null;
let sortConfig = { key: null, direction: 'asc' };
let gradeChart = null;
let subChart = null;

// --- Initialize ---
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    updateDashboard();
    document.getElementById('currentDate').innerText = new Date().toLocaleDateString();
});

// --- Theme Toggle ---
function initTheme() {
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggle.innerText = "☀️ Light Mode";
    }
}

themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    themeToggle.innerText = isDark ? "☀️ Light Mode" : "🌙 Dark Mode";
});

// --- Data Logic ---
function calculateResult(p, c, m) {
    const total = p + c + m;
    const percentage = parseFloat((total / 3).toFixed(2));
    const isPass = p >= 33 && c >= 33 && m >= 33;
    let grade = "F";
    if (percentage >= 90) grade = "A";
    else if (percentage >= 75) grade = "B";
    else if (percentage >= 60) grade = "C";
    else if (percentage >= 40) grade = "D";
    return { total, percentage, status: isPass ? "PASS" : "FAIL", grade };
}

resultForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const roll = document.getElementById('rollNumber').value.trim();
    if (getFromStorage().some(s => s.roll === roll)) return alert("Roll number exists!");
    
    const students = getFromStorage();
    students.push(getFormData());
    saveAndRefresh(students);
});

updateBtn.addEventListener('click', () => {
    let students = getFromStorage();
    students = students.map(s => s.roll === currentEditRoll ? getFormData() : s);
    saveAndRefresh(students);
    resetFormUI();
});

// --- CRUD UI Helpers ---
window.editResult = (roll) => {
    const student = getFromStorage().find(s => s.roll === roll);
    if (student) {
        document.getElementById('studentName').value = student.name;
        document.getElementById('rollNumber').value = student.roll;
        document.getElementById('rollNumber').disabled = true;
        document.getElementById('physics').value = student.physics;
        document.getElementById('chemistry').value = student.chemistry;
        document.getElementById('maths').value = student.maths;
        addBtn.disabled = true;
        updateBtn.disabled = false;
        currentEditRoll = roll;
    }
};

window.deleteResult = (roll) => {
    if(confirm("Delete record?")) {
        saveAndRefresh(getFromStorage().filter(s => s.roll !== roll));
    }
};

// --- Sorting & Filtering ---
function handleSort(key) {
    const direction = (sortConfig.key === key && sortConfig.direction === 'asc') ? 'desc' : 'asc';
    sortConfig = { key, direction };
    applyAllFilters();
}

function applyAllFilters() {
    let data = getFromStorage();
    const term = searchBar.value.toLowerCase();
    const grade = filterGrade.value;
    const status = filterStatus.value;

    data = data.filter(s => 
        (s.name.toLowerCase().includes(term) || s.roll.includes(term)) &&
        (grade === 'all' || s.grade === grade) &&
        (status === 'all' || s.status === status)
    );

    if (sortConfig.key) {
        data.sort((a, b) => {
            const v1 = a[sortConfig.key], v2 = b[sortConfig.key];
            return sortConfig.direction === 'asc' ? (v1 > v2 ? 1 : -1) : (v1 < v2 ? 1 : -1);
        });
    }
    updateDashboard(data);
}

[searchBar, filterGrade, filterStatus].forEach(el => el.addEventListener('input', applyAllFilters));

// --- Dashboard & Charts ---
function updateDashboard(data = getFromStorage()) {
    resultBody.innerHTML = '';
    data.forEach(s => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${s.name}</td><td>${s.roll}</td><td>${s.physics}</td><td>${s.chemistry}</td><td>${s.maths}</td>
            <td>${s.total}</td><td>${s.percentage}%</td><td><span class="grade-${s.grade}">${s.grade}</span></td>
            <td class="status-${s.status.toLowerCase()}">${s.status}</td>
            <td class="no-print"><button onclick="editResult('${s.roll}')">Edit</button> <button onclick="deleteResult('${s.roll}')">Del</button></td>`;
        resultBody.appendChild(row);
    });
    renderStats();
    updateCharts();
}

function updateCharts() {
    const d = getFromStorage();
    const grades = {A:0, B:0, C:0, D:0, F:0};
    let p=0, c=0, m=0;
    d.forEach(s => { grades[s.grade]++; p+=s.physics; c+=s.chemistry; m+=s.maths; });
    const count = d.length || 1;

    if(gradeChart) gradeChart.destroy();
    if(subChart) subChart.destroy();

    gradeChart = new Chart(document.getElementById('gradeChart'), {
        type: 'doughnut',
        data: { labels: Object.keys(grades), datasets: [{ data: Object.values(grades), backgroundColor: ['#10b981', '#4f46e5', '#f59e0b', '#64748b', '#ef4444'] }] }
    });
    subChart = new Chart(document.getElementById('subjectChart'), {
        type: 'bar',
        data: { labels: ['Physics', 'Chemistry', 'Maths'], datasets: [{ label: 'Avg %', data: [(p/count).toFixed(1), (c/count).toFixed(1), (m/count).toFixed(1)], backgroundColor: '#4f46e5' }] }
    });
}

// --- Export & Print ---
document.getElementById('exportCSV').addEventListener('click', () => {
    const students = getFromStorage();
    let csv = "Name,Roll,Physics,Chemistry,Maths,Total,Percentage,Grade,Status\n";
    students.forEach(s => csv += `${s.name},${s.roll},${s.physics},${s.chemistry},${s.maths},${s.total},${s.percentage},${s.grade},${s.status}\n`);
    const blob = new Blob([csv], {type: 'text/csv'});
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'results.csv'; a.click();
});

document.getElementById('printReport').addEventListener('click', () => window.print());

// --- General Helpers ---
function getFormData() {
    const p = parseInt(document.getElementById('physics').value), c = parseInt(document.getElementById('chemistry').value), m = parseInt(document.getElementById('maths').value);
    return { name: document.getElementById('studentName').value, roll: document.getElementById('rollNumber').value, physics: p, chemistry: c, maths: m, ...calculateResult(p, c, m) };
}
function getFromStorage() { return JSON.parse(localStorage.getItem('studentResults')) || []; }
function saveAndRefresh(data) { localStorage.setItem('studentResults', JSON.stringify(data)); updateDashboard(); resultForm.reset(); }
function resetFormUI() { document.getElementById('rollNumber').disabled = false; addBtn.disabled = false; updateBtn.disabled = true; currentEditRoll = null; }
function renderStats() {
    const d = getFromStorage();
    document.getElementById('totalStudents').innerText = d.length;
    if(d.length) {
        document.getElementById('avgPercentage').innerText = (d.reduce((a,b)=>a+b.percentage,0)/d.length).toFixed(1)+'%';
        document.getElementById('highestScore').innerText = Math.max(...d.map(s=>s.percentage))+'%';
        document.getElementById('totalPassed').innerText = d.filter(s=>s.status==='PASS').length;
    }
}