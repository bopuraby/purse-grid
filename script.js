const API_BASE = '/api';

// State
let currentDate = new Date(); // Viewing month
let selectedDate = null;      // Clicked date
let diaryMap = {};            // 'YYYY-MM-DD': entry
let workoutMap = {};          // 'YYYY-MM-DD': [workouts]

// DOM Elements
const els = {
    grid: document.getElementById('calendar-grid'),
    monthTitle: document.getElementById('current-month-title'),
    prevBtn: document.getElementById('prev-month'),
    nextBtn: document.getElementById('next-month'),

    modal: document.getElementById('interaction-modal'),
    closeBtn: document.getElementById('modal-close'),
    modalDate: document.getElementById('modal-date-title'),

    tabDiary: document.querySelector('.tab-btn[data-tab="diary"]'),
    tabGym: document.querySelector('.tab-btn[data-tab="gym"]'),
    paneDiary: document.getElementById('pane-diary'),
    paneGym: document.getElementById('pane-gym'),

    diaryInput: document.getElementById('modal-diary-input'),
    diaryHistory: document.getElementById('modal-diary-history'),

    gymName: document.getElementById('modal-gym-name'),
    gymWeight: document.getElementById('modal-gym-weight'),
    gymReps: document.getElementById('modal-gym-reps'),
    gymSets: document.getElementById('modal-gym-sets'),
    gymHistory: document.getElementById('modal-gym-history'),
    gymChips: document.getElementById('modal-gym-chips')
};

// Init
document.addEventListener('DOMContentLoaded', async () => {
    await checkLoginStatus(); // Check auth first
    fetchData().then(() => renderCalendar());
    setupEventListeners();
    setupGymChips();
});

// --- Auth ---
async function checkLoginStatus() {
    try {
        const res = await fetch('/api/me');
        if (res.status === 401) {
            window.location.href = '/login.html';
            return;
        }
        const data = await res.json();
        if (data.username) {
            document.getElementById('user-greeting').innerText = `Hello, ${data.username}`;
        }
    } catch (e) {
        console.error("Auth check failed", e);
    }
}

document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
});


// --- Data Fetching ---
async function fetchData() {
    try {
        const [dRes, wRes] = await Promise.all([
            fetch(`${API_BASE}/diaries`),
            fetch(`${API_BASE}/workouts?period=all`)
        ]);

        if (dRes.status === 401 || wRes.status === 401) {
            window.location.href = '/login.html';
            return;
        }

        const diaries = await dRes.json();
        const workouts = await wRes.json();

        diaryMap = {};
        diaries.forEach(d => diaryMap[d.date] = d);

        workoutMap = {};
        workouts.forEach(w => {
            if (!workoutMap[w.date]) workoutMap[w.date] = [];
            workoutMap[w.date].push(w);
        });

    } catch (e) {
        console.error("Data Load Error:", e);
    }
}

// --- Calendar Rendering ---
function renderCalendar() {
    els.grid.innerHTML = '';

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // Title
    els.monthTitle.innerText = `${year}년 ${month + 1}월`;

    // Days calc
    const firstDay = new Date(year, month, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Empty slots
    for (let i = 0; i < firstDay; i++) {
        const div = document.createElement('div');
        div.className = 'day-cell empty';
        els.grid.appendChild(div);
    }

    // Date cells
    const todayStr = new Date().toISOString().split('T')[0];

    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = formatDateStr(year, month, d);
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        if (dateStr === todayStr) cell.classList.add('today');

        // Date Number
        const numSpan = document.createElement('span');
        numSpan.className = 'day-num';
        numSpan.innerText = d;
        cell.appendChild(numSpan);

        // Content Preview Container
        const previewList = document.createElement('div');
        previewList.className = 'preview-list';

        // 1. Diary Preview
        if (diaryMap[dateStr]) {
            const div = document.createElement('div');
            div.className = 'preview-item diary-prev';
            // Show first 8 chars
            div.innerText = diaryMap[dateStr].content.substring(0, 10) + '...';
            previewList.appendChild(div);
        }

        // 2. Gym Preview
        if (workoutMap[dateStr]) {
            const workouts = workoutMap[dateStr];
            // Show up to 2 items
            workouts.slice(0, 2).forEach(w => {
                const div = document.createElement('div');
                div.className = 'preview-item gym-prev';
                const label = w.exercise || w.comment || w.type;
                const detail = w.weight ? `${w.weight}kg` : '';
                div.innerText = `${label} ${detail}`;
                previewList.appendChild(div);
            });
            if (workouts.length > 2) {
                const more = document.createElement('div');
                more.className = 'preview-item gym-prev';
                more.innerText = `+${workouts.length - 2} 더보기`;
                previewList.appendChild(more);
            }
        }
        cell.appendChild(previewList);

        // Click
        cell.onclick = () => openModal(dateStr);

        els.grid.appendChild(cell);
    }
    renderGraph();
}

function formatDateStr(y, m, d) {
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
}

// --- Modal Logic ---
function openModal(dateStr) {
    selectedDate = dateStr;
    const [y, m, d] = dateStr.split('-');
    els.modalDate.innerText = `${y}년 ${m}월 ${d}일`;
    els.modal.classList.remove('hidden');

    // Load existing data
    loadDiaryForDate(dateStr);
    loadGymForDate(dateStr);

    // Default tab
    switchTab('diary');
}

function closeModal() {
    els.modal.classList.add('hidden');
    fetchData().then(() => {
        renderCalendar();
        // Graph is called inside renderCalendar, but safe to call here if needed
    });
}


function switchTab(tab) {
    if (tab === 'diary') {
        els.tabDiary.classList.add('active');
        els.tabGym.classList.remove('active');
        els.paneDiary.classList.add('active');
        els.paneGym.classList.remove('active');
    } else {
        els.tabGym.classList.add('active');
        els.tabDiary.classList.remove('active');
        els.paneGym.classList.add('active');
        els.paneDiary.classList.remove('active');
    }
}

// State
let editingDiaryId = null;
let editingWorkoutId = null;

// --- Data Operations ---
function loadDiaryForDate(date) {
    const entry = diaryMap[date];
    // Reset editing state when Date changes
    editingDiaryId = null;
    document.getElementById('btn-save-diary').innerText = '일기 저장하기';

    if (entry) {
        els.diaryInput.value = entry.content;
        // Show Edit/Delete controls for existing entry? 
        // Actually for Diary it's 1 per day, so let's just use the main input as "Edit" always if exists.
        // But let's add a DELETE button.
        els.diaryHistory.innerHTML = `
            <div class="log-item">
                <div>작성됨: ${entry.content.substring(0, 20)}...</div>
                <div style="text-align:right; margin-top:5px;">
                    <button class="sm-btn delete-btn" onclick="deleteDiary(${entry.id})">삭제</button>
                    <!-- Diary is always editable via main textarea, so explicit edit btn not strictly needed, 
                         but needed to trigger PUT instead of POST if we strictly separate them.
                         Actually simpler: if entry exists, SAVE button acts as UPDATE. -->
                </div>
            </div>`;
        // If entry exists, next save should be PUT
        editingDiaryId = entry.id;
        document.getElementById('btn-save-diary').innerText = '일기 수정하기';
    } else {
        els.diaryInput.value = '점심 : \n저녁 : \n오늘하루 : ';
        els.diaryHistory.innerHTML = '<div style="color:#666; font-size:0.8rem;">작성된 일기가 없습니다.</div>';
    }
}

function loadGymForDate(date) {
    const list = workoutMap[date] || [];
    els.gymHistory.innerHTML = '';

    // Reset form
    resetGymForm();

    // Reset Body Weight UI
    document.getElementById('modal-body-weight').value = '';
    currentBodyWeightId = null;
    document.getElementById('btn-save-weight').innerText = '저장';
    document.getElementById('btn-delete-weight').style.display = 'none';

    if (list.length === 0) {
        els.gymHistory.innerHTML = '<div style="color:#666; font-size:0.8rem;">운동 기록이 없습니다.</div>';
        return;
    }

    let hasRegularWorkout = false;

    list.forEach(w => {
        // Special handling for Body Weight: Manage via Top Input, NOT List
        if (w.type === 'BodyWeight') {
            currentBodyWeightId = w.id;
            document.getElementById('modal-body-weight').value = w.weight;
            document.getElementById('btn-save-weight').innerText = '수정';
            document.getElementById('btn-delete-weight').style.display = 'inline-block';
            return; // Skip adding to list
        }

        hasRegularWorkout = true;

        const div = document.createElement('div');
        div.className = 'log-item';
        div.style.display = 'flex';
        div.style.justifyContent = 'space-between';
        div.style.alignItems = 'center';

        let subHtml = '';
        if (w.weight !== undefined && w.weight !== null) {
            subHtml = `<strong>${w.exercise || w.comment}</strong>: ${w.weight}kg x ${w.reps}회 x ${w.sets}세트`;
        } else {
            subHtml = `<strong>${w.type}</strong>: ${w.duration}분 (${w.comment})`;
        }

        div.innerHTML = `
            <div>${subHtml}</div>
            <div style="min-width:80px; text-align:right;">
                <button class="sm-btn edit-btn" onclick="startEditGym(${w.id})">수정</button>
                <button class="sm-btn delete-btn" onclick="deleteGym(${w.id})">삭제</button>
            </div>
        `;
        els.gymHistory.appendChild(div);
    });

    if (!hasRegularWorkout) {
        els.gymHistory.innerHTML = '<div style="color:#666; font-size:0.8rem;">운동 기록이 없습니다.</div>';
    }
}

// --- Actions ---

// Diary
async function saveDiaryFromModal() {
    const content = els.diaryInput.value;
    if (!content) return;

    if (editingDiaryId) {
        // UPDATE
        await fetch(`${API_BASE}/diaries/${editingDiaryId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content })
        });
    } else {
        // CREATE
        await fetch(`${API_BASE}/diaries`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: selectedDate, content, weather_info: 'RazerLog' })
        });
    }

    await fetchData();
    loadDiaryForDate(selectedDate);
    renderCalendar();
}

async function deleteDiary(id) {
    if (!confirm('정말 일기를 삭제하시겠습니까?')) return;
    await fetch(`${API_BASE}/diaries/${id}`, { method: 'DELETE' });
    await fetchData();
    loadDiaryForDate(selectedDate);
    renderCalendar();
}

// Gym
function resetGymForm() {
    editingWorkoutId = null;
    els.gymName.value = '';
    els.gymWeight.value = '';
    els.gymReps.value = '15';
    els.gymSets.value = '3';
    document.getElementById('btn-save-gym').innerText = '운동 기록하기';
    document.querySelectorAll('.gym-chip').forEach(c => c.classList.remove('selected'));
}

function startEditGym(id) {
    const list = workoutMap[selectedDate] || [];
    const w = list.find(item => item.id === id);
    if (!w) return;

    editingWorkoutId = id;
    els.gymName.value = w.exercise || w.comment;
    els.gymWeight.value = w.weight;
    els.gymReps.value = w.reps;
    els.gymSets.value = w.sets;

    document.getElementById('btn-save-gym').innerText = '기록 수정하기';

    // Highlight chip if matches
    document.querySelectorAll('.gym-chip').forEach(c => {
        if (c.innerText === (w.exercise || w.comment)) c.classList.add('selected');
        else c.classList.remove('selected');
    });
}

// Body Weight
let currentBodyWeightId = null;

async function saveBodyWeight() {
    const weightVal = document.getElementById('modal-body-weight').value;
    if (!weightVal) return;

    const body = {
        date: selectedDate,
        type: 'BodyWeight',
        duration: 0,
        comment: '체중 기록',
        weight: parseFloat(weightVal),
        exercise: '체중',
        reps: 0,
        sets: 0
    };

    if (currentBodyWeightId) {
        // UPDATE
        await fetch(`${API_BASE}/workouts/${currentBodyWeightId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    } else {
        // CREATE
        await fetch(`${API_BASE}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    }

    await fetchData();
    // reloadGymForDate via openModal logic or direct call? Direct call safest.
    loadGymForDate(selectedDate);
    renderCalendar();
}

async function deleteBodyWeight() {
    if (!currentBodyWeightId) return;
    if (!confirm('체중 기록을 삭제하시겠습니까?')) return;

    await fetch(`${API_BASE}/workouts/${currentBodyWeightId}`, { method: 'DELETE' });

    await fetchData();
    loadGymForDate(selectedDate);
    renderCalendar();
}

async function saveGymFromModal() {
    const name = els.gymName.value || 'Workout';
    const weight = els.gymWeight.value || 0;
    const reps = els.gymReps.value || 0;
    const sets = els.gymSets.value || 0;

    const body = {
        date: selectedDate,
        type: 'Gym',
        duration: 0,
        comment: name,
        weight,
        exercise: name,
        reps,
        sets
    };

    if (editingWorkoutId) {
        // UPDATE
        await fetch(`${API_BASE}/workouts/${editingWorkoutId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    } else {
        // CREATE
        await fetch(`${API_BASE}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    }

    resetGymForm();
    await fetchData();
    loadGymForDate(selectedDate);
    renderCalendar();
}

async function deleteGym(id) {
    if (!confirm('삭제하시겠습니까?')) return;
    await fetch(`${API_BASE}/workouts/${id}`, { method: 'DELETE' });

    // If we were editing this one, reset form
    if (editingWorkoutId === id) resetGymForm();

    await fetchData();
    loadGymForDate(selectedDate);
    renderCalendar();
}

// --- Event Listeners ---
function setupEventListeners() {
    els.prevBtn.onclick = () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
    };
    els.nextBtn.onclick = () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
    };

    els.closeBtn.onclick = closeModal;

    els.tabDiary.onclick = () => switchTab('diary');
    els.tabGym.onclick = () => switchTab('gym');

    // Close on overlay click
    els.modal.onclick = (e) => {
        if (e.target === els.modal) closeModal();
    };
}

// --- Graph Rendering ---
function renderGraph() {
    const canvas = document.getElementById('workoutGraph');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Resize canvas
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    const w = canvas.width;
    const h = canvas.height;
    const padding = 40;

    // Clear
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, w, h);

    // Data Processing for Line Chart
    // 1. Filter workouts for current month
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const exerciseSeries = {};
    let maxWeight = 0;

    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = formatDateStr(year, month, d);
        if (workoutMap[dateStr]) {
            workoutMap[dateStr].forEach(wk => {
                if (wk.weight && wk.weight > 0) {
                    const name = wk.exercise || wk.comment || 'Unknown';
                    if (!exerciseSeries[name]) exerciseSeries[name] = [];
                    exerciseSeries[name].push({ day: d, weight: wk.weight });
                    if (wk.weight > maxWeight) maxWeight = wk.weight;
                }
            });
        }
    }

    // Scale
    const yMax = Math.ceil(maxWeight / 10) * 10 + 10; // Round up to nearest 10, add buffer

    // Draw Grid
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();

    // X-axis Grid (Days)
    const xStep = (w - padding * 2) / (daysInMonth - 1);
    for (let i = 0; i < daysInMonth; i += 2) { // Every 2 days
        const x = padding + i * xStep;
        ctx.moveTo(x, padding);
        ctx.lineTo(x, h - padding);

        ctx.fillStyle = '#666';
        ctx.font = '10px sans-serif';
        ctx.fillText(i + 1, x - 3, h - padding + 15);
    }

    // Y-axis Grid (Weight)
    const yStep = (h - padding * 2) / 5; // 5 lines
    for (let i = 0; i <= 5; i++) {
        const y = h - padding - i * yStep;
        const val = Math.round((yMax / 5) * i);
        ctx.moveTo(padding, y);
        ctx.lineTo(w - padding, y);

        ctx.fillStyle = '#666';
        ctx.fillText(val, 5, y + 3);
    }
    ctx.stroke();

    // Draw Lines
    const colors = [
        '#44d62c', '#ff0055', '#3498db', '#f1c40f', '#9b59b6', '#00e5ff'
    ];
    let colorIdx = 0;

    Object.keys(exerciseSeries).forEach(name => {
        const points = exerciseSeries[name];
        if (points.length < 1) return;

        const color = colors[colorIdx % colors.length];
        colorIdx++;

        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();

        // Sort by day just in case
        points.sort((a, b) => a.day - b.day);

        points.forEach((p, idx) => {
            const x = padding + (p.day - 1) * xStep;
            const ratio = p.weight / yMax;
            const y = h - padding - (ratio * (h - padding * 2));

            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);

            // Draw Point
            ctx.fillRect(x - 2, y - 2, 4, 4);
        });

        ctx.stroke();

        // Legend text (End of line)
        const lastP = points[points.length - 1];
        const lx = padding + (lastP.day - 1) * xStep;
        const ratio = lastP.weight / yMax;
        const ly = h - padding - (ratio * (h - padding * 2));

        ctx.font = '12px Outfit';
        ctx.fillText(`${name} (${lastP.weight}kg)`, lx + 5, ly);
    });
}

// --- Gym Logic ---

const exerciseCategories = {
    '가슴': ['벤치프레스', '인클라인 벤치', '덤벨 프레스', '딥스', '플라이'],
    '등': ['데드리프트', '풀업', '랫풀다운', '바벨 로우', '시티드 로우'],
    '하체': ['스쿼트', '레그 프레스', '런지', '레그 익스텐션', '카프 레이즈'],
    '어깨': ['오버헤드 프레스', '사이드 레터럴 레이즈', '프론트 레이즈', '페이스 풀'],
    '팔': ['덤벨 컬', '해머 컬', '트라이셉스 익스텐션', '푸쉬다운'],
    '기타 운동': ['런닝', '골프', '자전거']
};

let currentGymMode = 'weight';

function setupGymChips() {
    renderGymChips();
}

function renderGymChips() {
    const container = document.getElementById('modal-gym-chips');
    container.innerHTML = '';

    for (const [category, items] of Object.entries(exerciseCategories)) {
        // Category Label
        const label = document.createElement('div');
        label.innerText = category;
        label.style.fontSize = '0.8rem';
        label.style.color = '#888';
        label.style.marginTop = '10px';
        label.style.marginBottom = '5px';
        label.style.width = '100%';
        label.style.borderBottom = '1px solid #333';
        container.appendChild(label);

        // Grid for chips
        const chipRow = document.createElement('div');
        chipRow.style.display = 'flex';
        chipRow.style.flexWrap = 'wrap';
        chipRow.style.gap = '5px';
        container.appendChild(chipRow);

        // Items
        items.forEach(exName => {
            const chip = document.createElement('div');
            chip.className = 'gym-chip';
            chip.innerText = exName;
            chip.onclick = () => selectGymChip(chip, exName, category);
            chipRow.appendChild(chip);
        });
    }
}

function selectGymChip(el, name, category) {
    // UI Highlight
    document.querySelectorAll('.gym-chip').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');

    // Set Name
    els.gymName.value = name;

    // Toggle Mode
    if (category === '기타 운동') {
        setGymInputMode('time');
    } else {
        setGymInputMode('weight');
    }
}

function setGymInputMode(mode) {
    currentGymMode = mode;
    const weightInput = document.getElementById('modal-gym-weight');
    const durationInput = document.getElementById('modal-gym-duration');

    if (mode === 'time') {
        weightInput.style.display = 'none';
        durationInput.style.display = 'block';
    } else {
        weightInput.style.display = 'block';
        durationInput.style.display = 'none';
    }
}

function renderGymHistory(list) {
    els.gymHistory.innerHTML = '';
    const gymNodes = list.filter(w => w.type === 'Gym');

    const hasRegularWorkout = gymNodes.length > 0;

    gymNodes.forEach(w => {
        const div = document.createElement('div');
        div.className = 'history-item';

        // Display Text
        let subHtml = '';
        if (w.duration > 0) {
            // Cardio style
            subHtml = `<span style="color:#2ecc71">${w.duration}분</span>`;
        } else {
            // Weight style
            subHtml = `<span style="color:#e74c3c">${w.weight}kg</span>`;
        }

        // Add Reps/Sets info if meaningful
        if (w.reps > 0 || w.sets > 0) {
            subHtml += ` <span style="color:#aaa; font-size:0.8rem;">(${w.sets}세트 ${w.reps}회)</span>`;
        }

        div.innerHTML = `
            <div>
                <span class="history-title">${w.exercise || w.comment}</span>
            </div>
            <div>${subHtml}</div>
            <div style="min-width:80px; text-align:right;">
                <button class="sm-btn edit-btn" onclick="startEditGym(${w.id})">수정</button>
                <button class="sm-btn delete-btn" onclick="deleteGym(${w.id})">삭제</button>
            </div>
        `;
        els.gymHistory.appendChild(div);
    });

    if (!hasRegularWorkout) {
        els.gymHistory.innerHTML = '<div style="color:#666; font-size:0.8rem;">운동 기록이 없습니다.</div>';
    }
}

// Gym Save
function resetGymForm() {
    editingWorkoutId = null;
    els.gymName.value = '';

    // Reset inputs
    document.getElementById('modal-gym-weight').value = '';
    document.getElementById('modal-gym-duration').value = '';

    els.gymReps.value = '15';
    els.gymSets.value = '3';

    document.getElementById('btn-save-gym').innerText = '운동 기록하기';
    document.querySelectorAll('.gym-chip').forEach(c => c.classList.remove('selected'));

    // Default mode back to weight
    setGymInputMode('weight');
}

function startEditGym(id) {
    const list = workoutMap[selectedDate] || [];
    const w = list.find(item => item.id === id);
    if (!w) return;

    editingWorkoutId = id;
    els.gymName.value = w.exercise || w.comment;

    // Detect Mode
    if (w.duration > 0) {
        setGymInputMode('time');
        document.getElementById('modal-gym-duration').value = w.duration;
        document.getElementById('modal-gym-weight').value = '';
    } else {
        setGymInputMode('weight');
        document.getElementById('modal-gym-weight').value = w.weight;
        document.getElementById('modal-gym-duration').value = '';
    }

    els.gymReps.value = w.reps;
    els.gymSets.value = w.sets;

    document.getElementById('btn-save-gym').innerText = '기록 수정하기';

    // Highlight chip if matches
    // Need to find category to verify mode, but name match is enough for highlighting
    // This simple match might highlight the wrong chip if same name exists in multiple categories (unlikely here)
    document.querySelectorAll('.gym-chip').forEach(c => {
        if (c.innerText === (w.exercise || w.comment)) c.classList.add('selected');
        else c.classList.remove('selected');
    });
}
// Gym
async function saveGymFromModal() {
    const name = els.gymName.value || 'Workout';

    // Read based on mode
    let weight = 0;
    let duration = 0;

    if (currentGymMode === 'time') {
        duration = parseFloat(document.getElementById('modal-gym-duration').value) || 0;
    } else {
        weight = parseFloat(document.getElementById('modal-gym-weight').value) || 0;
    }

    const reps = els.gymReps.value || 0;
    const sets = els.gymSets.value || 0;

    const body = {
        date: selectedDate,
        type: 'Gym',
        duration,
        comment: name,
        weight,
        exercise: name,
        reps,
        sets
    };

    if (editingWorkoutId) {
        // UPDATE
        await fetch(`${API_BASE}/workouts/${editingWorkoutId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    } else {
        // CREATE
        await fetch(`${API_BASE}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    }

    await fetchData();
    loadGymForDate(selectedDate);
    renderCalendar();
    resetGymForm(); // Reset after save
}
