// ==================== アプリケーション状態 ====================
let tasks = [];
let currentFilter = {
    priority: 'all',
    category: 'all',
    status: 'all',
    search: '',
    sortBy: 'created-desc'
};

// ==================== localStorage ユーティリティ ====================
const STORAGE_KEY = 'todo-app-tasks';

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        console.error('タスクの保存に失敗しました:', error);
        alert('タスクの保存に失敗しました。ストレージが利用できない可能性があります。');
    }
}

function loadTasks() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            tasks = JSON.parse(stored);
            // データ検証
            tasks = tasks.filter(task => task && task.id && task.title);
        }
    } catch (error) {
        console.error('タスクの読み込みに失敗しました:', error);
        tasks = [];
    }
}

// ==================== タスク管理関数 ====================
function generateId() {
    return `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function createTask(formData) {
    const task = {
        id: generateId(),
        title: formData.title.trim(),
        description: formData.description ? formData.description.trim() : '',
        completed: false,
        priority: formData.priority || 'medium',
        category: formData.category ? formData.category.trim() : '',
        dueDate: formData.dueDate || '',
        createdAt: Date.now()
    };

    tasks.unshift(task); // 先頭に追加
    saveTasks();
    return task;
}

function updateTask(id, updates) {
    const index = tasks.findIndex(task => task.id === id);
    if (index !== -1) {
        tasks[index] = { ...tasks[index], ...updates };
        saveTasks();
        return tasks[index];
    }
    return null;
}

function deleteTask(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
}

function toggleTaskComplete(id) {
    const task = tasks.find(task => task.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasks();
        return task;
    }
    return null;
}

function getTask(id) {
    return tasks.find(task => task.id === id);
}

// ==================== フィルタリング & ソート ====================
function filterTasks() {
    let filtered = [...tasks];

    // 検索
    if (currentFilter.search) {
        const searchLower = currentFilter.search.toLowerCase();
        filtered = filtered.filter(task =>
            task.title.toLowerCase().includes(searchLower) ||
            (task.description && task.description.toLowerCase().includes(searchLower))
        );
    }

    // 優先度フィルター
    if (currentFilter.priority !== 'all') {
        filtered = filtered.filter(task => task.priority === currentFilter.priority);
    }

    // カテゴリフィルター
    if (currentFilter.category !== 'all') {
        filtered = filtered.filter(task => task.category === currentFilter.category);
    }

    // 状態フィルター
    if (currentFilter.status === 'active') {
        filtered = filtered.filter(task => !task.completed);
    } else if (currentFilter.status === 'completed') {
        filtered = filtered.filter(task => task.completed);
    }

    // ソート
    filtered.sort((a, b) => {
        switch (currentFilter.sortBy) {
            case 'created-desc':
                return b.createdAt - a.createdAt;
            case 'created-asc':
                return a.createdAt - b.createdAt;
            case 'due-asc':
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(a.dueDate) - new Date(b.dueDate);
            case 'due-desc':
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                return new Date(b.dueDate) - new Date(a.dueDate);
            case 'priority-desc':
                const priorityOrder = { high: 3, medium: 2, low: 1 };
                return priorityOrder[b.priority] - priorityOrder[a.priority];
            case 'priority-asc':
                const priorityOrderAsc = { high: 3, medium: 2, low: 1 };
                return priorityOrderAsc[a.priority] - priorityOrderAsc[b.priority];
            default:
                return 0;
        }
    });

    return filtered;
}

function getAllCategories() {
    const categories = new Set();
    tasks.forEach(task => {
        if (task.category) {
            categories.add(task.category);
        }
    });
    return Array.from(categories).sort();
}

// ==================== 期限チェック ====================
function getDueDateStatus(dueDate) {
    if (!dueDate) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);

    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'overdue';
    if (diffDays <= 3) return 'due-soon';
    return 'normal';
}

function formatDueDate(dueDate) {
    if (!dueDate) return '';

    const date = new Date(dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);

    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const formatted = date.toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    if (diffDays < 0) return `${formatted} (期限切れ)`;
    if (diffDays === 0) return `${formatted} (今日)`;
    if (diffDays === 1) return `${formatted} (明日)`;
    if (diffDays <= 3) return `${formatted} (${diffDays}日後)`;
    return formatted;
}

// ==================== UI レンダリング ====================
function renderTasks() {
    const container = document.getElementById('tasks-container');
    const emptyState = document.getElementById('empty-state');
    const taskCount = document.getElementById('task-count');

    const filteredTasks = filterTasks();

    // タスク数を更新
    taskCount.textContent = `${filteredTasks.length} 件のタスク`;

    // 空状態の表示/非表示
    if (filteredTasks.length === 0) {
        emptyState.classList.remove('hidden');
        // 既存のタスクカードを削除
        const taskCards = container.querySelectorAll('.task-card');
        taskCards.forEach(card => card.remove());
        return;
    } else {
        emptyState.classList.add('hidden');
    }

    // タスクカードを生成
    container.innerHTML = '';
    container.appendChild(emptyState);

    filteredTasks.forEach(task => {
        const card = createTaskCard(task);
        container.appendChild(card);
    });
}

function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.classList.add(`priority-${task.priority}`);

    if (task.completed) {
        card.classList.add('completed');
    }

    // 期限ステータス
    if (task.dueDate && !task.completed) {
        const dueDateStatus = getDueDateStatus(task.dueDate);
        if (dueDateStatus === 'overdue') {
            card.classList.add('overdue');
        } else if (dueDateStatus === 'due-soon') {
            card.classList.add('due-soon');
        }
    }

    // 優先度ラベル
    const priorityLabels = {
        high: '高',
        medium: '中',
        low: '低'
    };

    card.innerHTML = `
        <div class="task-header">
            <input
                type="checkbox"
                class="task-checkbox"
                ${task.completed ? 'checked' : ''}
                data-id="${task.id}"
            >
            <div class="task-content">
                <div class="task-title">${escapeHtml(task.title)}</div>
                ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
                <div class="task-meta">
                    <span class="task-badge badge-priority-${task.priority}">
                        優先度: ${priorityLabels[task.priority]}
                    </span>
                    ${task.category ? `<span class="task-badge badge-category">${escapeHtml(task.category)}</span>` : ''}
                    ${task.dueDate ? `<span class="task-badge badge-due-date">📅 ${formatDueDate(task.dueDate)}</span>` : ''}
                </div>
                <div class="task-actions">
                    <button class="btn-small btn-edit" data-id="${task.id}">編集</button>
                    <button class="btn-small btn-delete" data-id="${task.id}">削除</button>
                </div>
            </div>
        </div>
    `;

    return card;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function updateCategoryFilters() {
    const categoryFilter = document.getElementById('filter-category');
    const categorySuggestions = document.getElementById('category-suggestions');

    const categories = getAllCategories();

    // フィルターセレクトを更新
    const currentValue = categoryFilter.value;
    categoryFilter.innerHTML = '<option value="all">すべて</option>';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categoryFilter.appendChild(option);
    });
    categoryFilter.value = currentValue;

    // データリストを更新（入力補完用）
    categorySuggestions.innerHTML = '';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        categorySuggestions.appendChild(option);
    });
}

// ==================== イベントハンドラー ====================
function handleTaskFormSubmit(e) {
    e.preventDefault();

    const formData = {
        title: document.getElementById('task-title').value,
        description: document.getElementById('task-description').value,
        priority: document.getElementById('task-priority').value,
        category: document.getElementById('task-category').value,
        dueDate: document.getElementById('task-due-date').value
    };

    // バリデーション
    if (!formData.title.trim()) {
        alert('タスク名を入力してください');
        return;
    }

    createTask(formData);
    e.target.reset();
    updateCategoryFilters();
    renderTasks();
}

function handleTaskCheckbox(e) {
    if (e.target.classList.contains('task-checkbox')) {
        const id = e.target.dataset.id;
        toggleTaskComplete(id);
        renderTasks();
    }
}

function handleTaskDelete(e) {
    if (e.target.classList.contains('btn-delete')) {
        const id = e.target.dataset.id;
        const task = getTask(id);

        if (task && confirm(`「${task.title}」を削除しますか？`)) {
            deleteTask(id);
            updateCategoryFilters();
            renderTasks();
        }
    }
}

function handleTaskEdit(e) {
    if (e.target.classList.contains('btn-edit')) {
        const id = e.target.dataset.id;
        const task = getTask(id);

        if (task) {
            openEditModal(task);
        }
    }
}

function openEditModal(task) {
    const modal = document.getElementById('edit-modal');

    document.getElementById('edit-task-id').value = task.id;
    document.getElementById('edit-task-title').value = task.title;
    document.getElementById('edit-task-description').value = task.description || '';
    document.getElementById('edit-task-priority').value = task.priority;
    document.getElementById('edit-task-category').value = task.category || '';
    document.getElementById('edit-task-due-date').value = task.dueDate || '';

    modal.classList.add('active');
}

function closeEditModal() {
    const modal = document.getElementById('edit-modal');
    modal.classList.remove('active');
}

function handleEditFormSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('edit-task-id').value;
    const updates = {
        title: document.getElementById('edit-task-title').value,
        description: document.getElementById('edit-task-description').value,
        priority: document.getElementById('edit-task-priority').value,
        category: document.getElementById('edit-task-category').value,
        dueDate: document.getElementById('edit-task-due-date').value
    };

    // バリデーション
    if (!updates.title.trim()) {
        alert('タスク名を入力してください');
        return;
    }

    updateTask(id, updates);
    closeEditModal();
    updateCategoryFilters();
    renderTasks();
}

function handleSearch(e) {
    currentFilter.search = e.target.value;
    renderTasks();
}

function handleFilterChange(e) {
    const filterId = e.target.id;

    if (filterId === 'filter-priority') {
        currentFilter.priority = e.target.value;
    } else if (filterId === 'filter-category') {
        currentFilter.category = e.target.value;
    } else if (filterId === 'filter-status') {
        currentFilter.status = e.target.value;
    } else if (filterId === 'sort-by') {
        currentFilter.sortBy = e.target.value;
    }

    renderTasks();
}

// ==================== 初期化 ====================
function init() {
    // タスクを読み込み
    loadTasks();

    // イベントリスナーを設定
    const taskForm = document.getElementById('task-form');
    taskForm.addEventListener('submit', handleTaskFormSubmit);

    const editForm = document.getElementById('edit-form');
    editForm.addEventListener('submit', handleEditFormSubmit);

    const tasksContainer = document.getElementById('tasks-container');
    tasksContainer.addEventListener('click', handleTaskCheckbox);
    tasksContainer.addEventListener('click', handleTaskDelete);
    tasksContainer.addEventListener('click', handleTaskEdit);

    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', handleSearch);

    const filterPriority = document.getElementById('filter-priority');
    filterPriority.addEventListener('change', handleFilterChange);

    const filterCategory = document.getElementById('filter-category');
    filterCategory.addEventListener('change', handleFilterChange);

    const filterStatus = document.getElementById('filter-status');
    filterStatus.addEventListener('change', handleFilterChange);

    const sortBy = document.getElementById('sort-by');
    sortBy.addEventListener('change', handleFilterChange);

    // モーダル関連
    const modalClose = document.getElementById('modal-close');
    modalClose.addEventListener('click', closeEditModal);

    const cancelEdit = document.getElementById('cancel-edit');
    cancelEdit.addEventListener('click', closeEditModal);

    const modal = document.getElementById('edit-modal');
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeEditModal();
        }
    });

    // Escキーでモーダルを閉じる
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeEditModal();
        }
    });

    // 初期レンダリング
    updateCategoryFilters();
    renderTasks();
}

// DOMContentLoaded後に初期化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
