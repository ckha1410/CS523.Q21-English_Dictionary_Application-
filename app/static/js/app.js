const ROOT_ID = "__root__";
const STEP_PAUSE_MS = 1000;
const FOCUS_MOVE_MS = 300;

const NODE_WIDTH = 86;
const NODE_HEIGHT = 42;
const NODE_RADIUS = 22;
const TREE_PADDING_X = 54;
const TREE_PADDING_Y = 44;
const SIBLING_GAP = 112;
const LEVEL_GAP = 118;
const BRANCH_STUB = 16;
const SVG_NS = "http://www.w3.org/2000/svg";

const actionToastEl = document.getElementById("action-toast");
const messageEl = document.getElementById("message");
const searchResultEl = document.getElementById("search-result");
const resultPanelEl = document.getElementById("result-panel");
const treeStateEl = document.getElementById("tree-state");
const treeVisualEl = document.getElementById("tree-visual");
const treeCanvasEl = document.getElementById("tree-canvas");
const treeOutlineEl = document.getElementById("tree-outline");
const treePanelEl = document.getElementById("tree-panel");
const treeActionBadgeEl = document.getElementById("tree-action-badge");
const entriesListEl = document.getElementById("entries-list");
const entryCountEl = document.getElementById("entry-count");
const historyListEl = document.getElementById("history-list");

let currentState = { entryCount: 0, entries: [], tree: null };
let visualNodeElements = new Map();
let visualEdgeElements = new Map();
let edgeSegmentsByPair = new Map();
let baseStyleById = new Map();
let animationToken = 0;
let pulseTimeout = null;
let toastTimeout = null;

const HIGHLIGHT_STYLES = {
    searchPath: { background: "#145fc8", border: "#0d468f", fontColor: "#ffffff" },
    addPath: { background: "#0b8f57", border: "#06653e", fontColor: "#ffffff" },
    deletePath: { background: "#c1121f", border: "#870d16", fontColor: "#ffffff" },
    changedNode: { background: "#f77f00", border: "#b45a00", fontColor: "#ffffff" },
};

function normalizeWord(word) {
    return String(word || "").trim().toLowerCase();
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function setMessage(text, type = "info") {
    messageEl.textContent = text;

    if (type === "error") {
        messageEl.style.borderLeftColor = "#c6413a";
        messageEl.style.background = "#fdeeed";
        messageEl.style.color = "#7e1f1a";
        return;
    }

    messageEl.style.borderLeftColor = "#0f8f6f";
    messageEl.style.background = "#eef8f4";
    messageEl.style.color = "#1d5d49";
}

function jumpToTreePanel() {
    if (!treePanelEl) {
        return;
    }

    treePanelEl.scrollIntoView({ behavior: "smooth", block: "start" });
    treePanelEl.classList.remove("focus-pulse");
    void treePanelEl.offsetWidth;
    treePanelEl.classList.add("focus-pulse");

    if (pulseTimeout) {
        window.clearTimeout(pulseTimeout);
    }
    pulseTimeout = window.setTimeout(() => {
        treePanelEl.classList.remove("focus-pulse");
    }, 1200);
}

function jumpToResultPanel() {
    if (!resultPanelEl) {
        return;
    }
    resultPanelEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showActionToast(message, variant = "success") {
    if (!actionToastEl) {
        return;
    }

    actionToastEl.textContent = message;
    actionToastEl.classList.remove("success", "search", "delete", "error");
    actionToastEl.classList.add(variant, "show");

    if (toastTimeout) {
        window.clearTimeout(toastTimeout);
    }

    toastTimeout = window.setTimeout(() => {
        actionToastEl.classList.remove("show");
    }, 3000);
}

function setTreeBadge(text, type = "info") {
    treeActionBadgeEl.textContent = text;
    treeActionBadgeEl.classList.remove("success", "warn", "error");

    if (type === "success") {
        treeActionBadgeEl.classList.add("success");
    } else if (type === "warn") {
        treeActionBadgeEl.classList.add("warn");
    } else if (type === "error") {
        treeActionBadgeEl.classList.add("error");
    }
}

function addHistory(text, type = "info") {
    if (historyListEl.children.length === 1 && historyListEl.children[0].classList.contains("empty")) {
        historyListEl.innerHTML = "";
    }

    const item = document.createElement("li");
    const timestamp = new Date().toLocaleTimeString("vi-VN", { hour12: false });
    item.textContent = `[${timestamp}] ${text}`;
    if (type === "error") {
        item.classList.add("error");
    }

    historyListEl.prepend(item);
    while (historyListEl.children.length > 12) {
        historyListEl.removeChild(historyListEl.lastChild);
    }
}

function renderSearchResult(data) {
    if (!data || !data.word || !data.meaning) {
        searchResultEl.className = "search-result empty";
        searchResultEl.textContent = "Chưa có kết quả tra cứu.";
        return;
    }

    searchResultEl.className = "search-result";
    searchResultEl.innerHTML = `
        <div class="result-word">${data.word}</div>
        <div class="result-meaning">${data.meaning}</div>
        <div class="result-note">Kết quả được truy xuất trực tiếp từ chỉ mục Radix Trie.</div>
    `;
}

function renderSearchNotFound(word) {
    searchResultEl.className = "search-result";
    searchResultEl.innerHTML = `
        <div class="result-word">${word}</div>
        <div class="result-meaning">Không tìm thấy nghĩa cho từ này.</div>
        <div class="result-note">Hãy kiểm tra chính tả hoặc thêm mục từ mới.</div>
    `;
}

function renderEntries(entries) {
    entriesListEl.innerHTML = "";

    if (!entries.length) {
        const empty = document.createElement("li");
        empty.className = "empty";
        empty.textContent = "Chưa có dữ liệu.";
        entriesListEl.appendChild(empty);
        return;
    }

    entries.forEach((entry) => {
        const item = document.createElement("li");

        const word = document.createElement("div");
        word.className = "entry-word";
        word.textContent = entry.word;

        const meaning = document.createElement("div");
        meaning.className = "entry-meaning";
        meaning.textContent = entry.meaning;

        item.appendChild(word);
        item.appendChild(meaning);
        entriesListEl.appendChild(item);
    });
}

function getNodeId(node) {
    if (!node || !node.word) {
        return ROOT_ID;
    }
    return node.word;
}

function buildOutlineNode(node, isRoot = false) {
    const item = document.createElement("li");
    item.className = "outline-node";
    const nodeId = isRoot ? ROOT_ID : getNodeId(node);

    const chip = document.createElement("div");
    chip.className = "outline-chip";
    chip.dataset.nodeId = nodeId;

    if (isRoot) {
        chip.classList.add("root");
    }
    if (node.isWord) {
        chip.classList.add("word");
    }

    const label = document.createElement("span");
    label.className = "outline-label";
    label.textContent = isRoot ? "ROOT" : node.label;
    chip.appendChild(label);

    if (node.isWord && node.meaning) {
        const meaning = document.createElement("span");
        meaning.className = "outline-meaning";
        meaning.textContent = `→ ${node.meaning}`;
        chip.appendChild(meaning);
    }

    item.appendChild(chip);

    if (node.children && node.children.length) {
        const branch = document.createElement("ul");
        branch.className = "outline-level";
        node.children.forEach((child) => {
            branch.appendChild(buildOutlineNode(child));
        });
        item.appendChild(branch);
    }

    return item;
}

function renderTreeOutline(tree) {
    if (!treeOutlineEl) {
        return;
    }

    treeOutlineEl.innerHTML = "";

    if (!tree) {
        treeOutlineEl.textContent = "Chưa có dữ liệu cây.";
        return;
    }

    const root = document.createElement("ul");
    root.className = "outline-level root";
    root.appendChild(buildOutlineNode(tree, true));
    treeOutlineEl.appendChild(root);
}

function clearOutlineHighlights() {
    if (!treeOutlineEl) {
        return;
    }

    treeOutlineEl
        .querySelectorAll(".outline-chip")
        .forEach((chip) => chip.classList.remove("path-focus", "add", "delete", "search", "changed-focus"));
}

function applyOutlinePathHighlight(nodeIds, mode) {
    if (!treeOutlineEl || !Array.isArray(nodeIds) || !nodeIds.length) {
        return;
    }

    for (const nodeId of nodeIds) {
        const chip = treeOutlineEl.querySelector(`.outline-chip[data-node-id="${nodeId}"]`);
        if (!chip) {
            continue;
        }
        chip.classList.add("path-focus", mode);
    }
}

function applyOutlineChangedHighlight(nodeIds) {
    if (!treeOutlineEl || !Array.isArray(nodeIds) || !nodeIds.length) {
        return;
    }

    for (const nodeId of nodeIds) {
        const chip = treeOutlineEl.querySelector(`.outline-chip[data-node-id="${nodeId}"]`);
        if (!chip) {
            continue;
        }
        chip.classList.add("changed-focus");
    }
}

async function focusOutlineNode(nodeId, token) {
    if (!treeOutlineEl || token !== animationToken) {
        return;
    }

    const chip = treeOutlineEl.querySelector(`.outline-chip[data-node-id="${nodeId}"]`);
    if (!chip) {
        return;
    }

    chip.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    await sleep(FOCUS_MOVE_MS);
}

async function animateOutlinePath(path, mode, token) {
    if (!path.length) {
        return;
    }

    for (let index = 0; index < path.length; index += 1) {
        if (token !== animationToken) {
            return;
        }

        clearOutlineHighlights();
        applyOutlinePathHighlight(path.slice(0, index + 1), mode);
        await focusOutlineNode(path[index], token);
        await sleep(STEP_PAUSE_MS);
    }
}

async function flashOutlineNodes(nodeIds, token) {
    if (!nodeIds.length || token !== animationToken) {
        return;
    }

    for (const nodeId of nodeIds) {
        if (token !== animationToken) {
            return;
        }
        clearOutlineHighlights();
        applyOutlineChangedHighlight([nodeId]);
        await focusOutlineNode(nodeId, token);
        await sleep(STEP_PAUSE_MS);
    }

    clearOutlineHighlights();
}

function getBaseStyle(node) {
    const isTerminalNode = Boolean(node?.isWord);

    return {
        color: { background: "#eaf2ff", border: isTerminalNode ? "#ff6d00" : "#c2cde2" },
        font: { color: "#1f5da8", size: 16, face: "Space Grotesk" },
        borderWidth: isTerminalNode ? 3.2 : 1.8,
        shadowCss: "0 3px 8px rgba(28, 53, 99, 0.14)",
    };
}

function createSvgPath(pathData, key) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", pathData);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "#8fb0df");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.dataset.edgeKey = key;
    return path;
}

function buildTreeLayout(tree) {
    const widthMap = new Map();
    const positionMap = new Map();
    let maxDepth = 0;

    function measure(node) {
        const children = node.children || [];
        if (!children.length) {
            widthMap.set(node, NODE_WIDTH);
            return NODE_WIDTH;
        }

        const childWidths = children.map((child) => measure(child));
        const totalChildWidth = childWidths.reduce((acc, value) => acc + value, 0) + SIBLING_GAP * (children.length - 1);
        const width = Math.max(NODE_WIDTH, totalChildWidth);
        widthMap.set(node, width);
        return width;
    }

    function assign(node, centerX, depth) {
        const nodeId = getNodeId(node);
        const y = TREE_PADDING_Y + depth * LEVEL_GAP;
        maxDepth = Math.max(maxDepth, depth);
        positionMap.set(nodeId, { x: centerX, y });

        const children = node.children || [];
        if (!children.length) {
            return;
        }

        const totalChildWidth = children
            .map((child) => widthMap.get(child) || NODE_WIDTH)
            .reduce((acc, value) => acc + value, 0) + SIBLING_GAP * (children.length - 1);

        let cursor = centerX - totalChildWidth / 2;
        for (const child of children) {
            const childWidth = widthMap.get(child) || NODE_WIDTH;
            const childCenterX = cursor + childWidth / 2;
            assign(child, childCenterX, depth + 1);
            cursor += childWidth + SIBLING_GAP;
        }
    }

    const totalWidth = measure(tree);
    const rootCenterX = TREE_PADDING_X + totalWidth / 2;
    assign(tree, rootCenterX, 0);

    return {
        positions: positionMap,
        canvasWidth: Math.max(980, Math.ceil(totalWidth + TREE_PADDING_X * 2)),
        canvasHeight: Math.max(620, Math.ceil(TREE_PADDING_Y * 2 + maxDepth * LEVEL_GAP + NODE_HEIGHT)),
    };
}

function collectNodeIds(tree) {
    const ids = new Set();

    function walk(node) {
        if (!node) {
            return;
        }
        ids.add(getNodeId(node));
        for (const child of node.children || []) {
            walk(child);
        }
    }

    walk(tree);
    return ids;
}

function findTraversalPath(tree, rawWord) {
    const word = normalizeWord(rawWord);
    const path = [ROOT_ID];

    if (!tree || !word) {
        return { path, matched: false };
    }

    let cursor = tree;
    let remaining = word;

    while (remaining.length > 0) {
        const children = cursor.children || [];
        const nextNode = children.find((child) => remaining.startsWith(child.label));

        if (!nextNode) {
            return { path, matched: false };
        }

        path.push(getNodeId(nextNode));
        remaining = remaining.slice(nextNode.label.length);
        cursor = nextNode;
    }

    return { path, matched: Boolean(cursor.isWord) };
}

function drawTree(tree) {
    visualNodeElements = new Map();
    visualEdgeElements = new Map();
    edgeSegmentsByPair = new Map();
    baseStyleById = new Map();
    treeCanvasEl.innerHTML = "";

    if (!tree) {
        return;
    }

    const { positions, canvasWidth, canvasHeight } = buildTreeLayout(tree);
    treeCanvasEl.style.width = `${canvasWidth}px`;
    treeCanvasEl.style.height = `${canvasHeight}px`;
    treeCanvasEl.style.position = "relative";

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "tree-svg");
    svg.setAttribute("width", `${canvasWidth}`);
    svg.setAttribute("height", `${canvasHeight}`);
    svg.setAttribute("viewBox", `0 0 ${canvasWidth} ${canvasHeight}`);
    treeCanvasEl.appendChild(svg);

    function renderEdges(node) {
        const parentId = getNodeId(node);
        const parentPos = positions.get(parentId);
        if (!parentPos) {
            return;
        }

        const children = node.children || [];
        if (!children.length) {
            return;
        }

        const parentBottom = parentPos.y + NODE_HEIGHT / 2;

        if (children.length === 1) {
            const child = children[0];
            const childId = getNodeId(child);
            const childPos = positions.get(childId);
            if (!childPos) {
                return;
            }

            const childTop = childPos.y - NODE_HEIGHT / 2;
            const edgeKey = `edge:${parentId}->${childId}`;
            const elbowY = parentBottom + BRANCH_STUB;
            const cornerRadius = 10;
            const d = `M ${parentPos.x} ${parentBottom} L ${parentPos.x} ${elbowY - cornerRadius} Q ${parentPos.x} ${elbowY} ${parentPos.x + Math.sign(childPos.x - parentPos.x || 1) * cornerRadius} ${elbowY} L ${childPos.x} ${elbowY} L ${childPos.x} ${childTop}`;
            const edgePath = createSvgPath(d, edgeKey);
            svg.appendChild(edgePath);
            visualEdgeElements.set(edgeKey, edgePath);
            edgeSegmentsByPair.set(`${parentId}->${childId}`, [edgeKey]);
        } else {
            const branchY = parentBottom + BRANCH_STUB;
            const childPositions = children
                .map((child) => ({ childId: getNodeId(child), pos: positions.get(getNodeId(child)) }))
                .filter((item) => Boolean(item.pos));

            if (!childPositions.length) {
                return;
            }

            const firstX = childPositions[0].pos.x;
            const lastX = childPositions[childPositions.length - 1].pos.x;

            const trunkKey = `trunk:${parentId}`;
            const trunkPath = createSvgPath(`M ${parentPos.x} ${parentBottom} L ${parentPos.x} ${branchY}`, trunkKey);
            svg.appendChild(trunkPath);
            visualEdgeElements.set(trunkKey, trunkPath);

            const cornerRadius = 12;
            const barStartX = firstX + cornerRadius;
            const barEndX = lastX - cornerRadius;

            const barKey = `bar:${parentId}`;
            const barPath = createSvgPath(`M ${barStartX} ${branchY} L ${barEndX} ${branchY}`, barKey);
            svg.appendChild(barPath);
            visualEdgeElements.set(barKey, barPath);

            for (const item of childPositions) {
                const childTop = item.pos.y - NODE_HEIGHT / 2;
                const legKey = `leg:${parentId}->${item.childId}`;
                let legD = `M ${item.pos.x} ${branchY} L ${item.pos.x} ${childTop}`;

                if (item.pos.x === firstX) {
                    legD = `M ${barStartX} ${branchY} Q ${firstX} ${branchY} ${firstX} ${branchY + cornerRadius} L ${firstX} ${childTop}`;
                } else if (item.pos.x === lastX) {
                    legD = `M ${barEndX} ${branchY} Q ${lastX} ${branchY} ${lastX} ${branchY + cornerRadius} L ${lastX} ${childTop}`;
                }

                const legPath = createSvgPath(legD, legKey);
                svg.appendChild(legPath);
                visualEdgeElements.set(legKey, legPath);
                edgeSegmentsByPair.set(`${parentId}->${item.childId}`, [trunkKey, barKey, legKey]);
            }
        }

        for (const child of children) {
            renderEdges(child);
        }
    }

    function renderNodes(node) {
        const nodeId = getNodeId(node);
        const pos = positions.get(nodeId);
        if (!pos) {
            return;
        }

        const isRoot = nodeId === ROOT_ID;
        const baseStyle = getBaseStyle(node);
        baseStyleById.set(nodeId, baseStyle);

        const nodeEl = document.createElement("div");
        nodeEl.className = "visual-node";
        nodeEl.dataset.nodeId = nodeId;
        nodeEl.title = isRoot ? "Nút gốc" : (node.meaning ? `${node.word} -> ${node.meaning}` : node.word || "node");
        nodeEl.textContent = isRoot ? "∅" : node.label;
        nodeEl.style.width = `${NODE_WIDTH}px`;
        nodeEl.style.height = `${NODE_HEIGHT}px`;
        nodeEl.style.left = `${pos.x}px`;
        nodeEl.style.top = `${pos.y}px`;
        nodeEl.style.borderRadius = `${NODE_RADIUS}px`;

        treeCanvasEl.appendChild(nodeEl);
        visualNodeElements.set(nodeId, nodeEl);

        for (const child of node.children || []) {
            renderNodes(child);
        }
    }

    renderEdges(tree);
    renderNodes(tree);
    restoreAllNodeStyles();
}

function restoreAllNodeStyles() {
    if (!visualNodeElements.size) {
        return;
    }

    for (const [id, style] of baseStyleById.entries()) {
        const nodeEl = visualNodeElements.get(id);
        if (!nodeEl) {
            continue;
        }
        nodeEl.style.background = style.color.background;
        nodeEl.style.borderColor = style.color.border;
        nodeEl.style.borderWidth = `${style.borderWidth}px`;
        nodeEl.style.color = style.font.color;
        nodeEl.style.boxShadow = style.shadowCss;
    }

    for (const edgeEl of visualEdgeElements.values()) {
        edgeEl.setAttribute("stroke", "#8fb0df");
        edgeEl.setAttribute("stroke-width", "2");
    }
}

function applyHighlight(nodeIds, style) {
    if (!Array.isArray(nodeIds) || !nodeIds.length) {
        return;
    }

    for (const id of nodeIds) {
        const nodeEl = visualNodeElements.get(id);
        if (!nodeEl) {
            continue;
        }
        nodeEl.style.background = style.background;
        nodeEl.style.borderColor = style.border;
        nodeEl.style.borderWidth = "2.6px";
        nodeEl.style.color = style.fontColor;
        nodeEl.style.boxShadow = "0 4px 12px rgba(9, 25, 52, 0.38)";
    }

    for (let index = 1; index < nodeIds.length; index += 1) {
        const pairKey = `${nodeIds[index - 1]}->${nodeIds[index]}`;
        const segmentKeys = edgeSegmentsByPair.get(pairKey) || [];
        for (const segmentKey of segmentKeys) {
            const edgeEl = visualEdgeElements.get(segmentKey);
            if (!edgeEl) {
                continue;
            }
            edgeEl.setAttribute("stroke", style.border);
            edgeEl.setAttribute("stroke-width", "3.6");
        }
    }
}

async function focusVisualNode(nodeId, token) {
    if (token !== animationToken) {
        return;
    }

    const nodeEl = visualNodeElements.get(nodeId);
    if (!nodeEl) {
        return;
    }

    const targetLeft = nodeEl.offsetLeft + nodeEl.offsetWidth / 2 - treeVisualEl.clientWidth / 2;
    const targetTop = nodeEl.offsetTop + nodeEl.offsetHeight / 2 - treeVisualEl.clientHeight / 2;

    treeVisualEl.scrollTo({
        left: Math.max(0, targetLeft),
        top: Math.max(0, targetTop),
        behavior: "smooth",
    });

    await sleep(FOCUS_MOVE_MS);
}

async function animatePath(path, style, token) {
    if (!path.length) {
        return;
    }

    for (let index = 0; index < path.length; index += 1) {
        if (token !== animationToken) {
            return;
        }

        restoreAllNodeStyles();
        applyHighlight(path.slice(0, index + 1), style);
        await focusVisualNode(path[index], token);
        await sleep(STEP_PAUSE_MS);
    }
}

async function flashNodes(nodeIds, style, token) {
    if (!nodeIds.length || token !== animationToken) {
        return;
    }

    for (const nodeId of nodeIds) {
        if (token !== animationToken) {
            return;
        }

        restoreAllNodeStyles();
        applyHighlight([nodeId], style);
        await focusVisualNode(nodeId, token);
        await sleep(STEP_PAUSE_MS);
    }

    restoreAllNodeStyles();
}

async function renderTreeWithAnimation(previousTree, currentTree, context = {}) {
    const token = ++animationToken;
    const action = context.action || "state";
    const targetWord = normalizeWord(context.word);

    const prevIds = collectNodeIds(previousTree);
    const nextIds = collectNodeIds(currentTree);
    const addedIds = [...nextIds].filter((id) => !prevIds.has(id));
    const removedCount = [...prevIds].filter((id) => !nextIds.has(id)).length;

    if (action === "delete" && previousTree) {
        drawTree(previousTree);
        renderTreeOutline(previousTree);
        setTreeBadge("Bước 1/2: Mô phỏng đường đi trên cây trực quan trước khi xóa...", "warn");
        const beforePath = findTraversalPath(previousTree, targetWord);
        await animatePath(beforePath.path, HIGHLIGHT_STYLES.deletePath, token);
        setTreeBadge("Bước 2/2: Mô phỏng đường đi trên cây cổ điển trước khi xóa...", "warn");
        await animateOutlinePath(beforePath.path, "delete", token);
        await sleep(240);
        if (token !== animationToken) {
            return;
        }
    }

    drawTree(currentTree);
    renderTreeOutline(currentTree);
    if (token !== animationToken) {
        return;
    }

    if (action === "search") {
        const pathInfo = findTraversalPath(currentTree, targetWord);
        if (pathInfo.matched) {
            setTreeBadge(`Bước 1/2: Tìm thấy đường đi cho "${targetWord}" trên cây trực quan`, "success");
        } else {
            setTreeBadge(`Bước 1/2: Chỉ khớp một phần đường đi của "${targetWord}" trên cây trực quan`, "error");
        }
        await animatePath(pathInfo.path, HIGHLIGHT_STYLES.searchPath, token);
        setTreeBadge("Bước 2/2: Minh họa lại đường đi trên cây cổ điển", "success");
        await animateOutlinePath(pathInfo.path, "search", token);
        return;
    }

    if (action === "add") {
        const pathInfo = findTraversalPath(currentTree, targetWord);
        setTreeBadge("Bước 1/2: Duyệt đường đi trên cây trực quan để thêm/cập nhật", "success");
        await animatePath(pathInfo.path, HIGHLIGHT_STYLES.addPath, token);
        if (addedIds.length > 0) {
            await flashNodes(addedIds, HIGHLIGHT_STYLES.changedNode, token);
        } else {
            await flashNodes(pathInfo.path.slice(-1), HIGHLIGHT_STYLES.changedNode, token);
        }

        if (token !== animationToken) {
            return;
        }

        setTreeBadge("Bước 2/2: Minh họa đường đi và node thay đổi trên cây cổ điển", "success");
        await animateOutlinePath(pathInfo.path, "add", token);
        if (addedIds.length > 0) {
            await flashOutlineNodes(addedIds, token);
            setTreeBadge(`Đã thêm ${addedIds.length} node mới vào cây`, "success");
        } else {
            await flashOutlineNodes(pathInfo.path.slice(-1), token);
            setTreeBadge("Đã cập nhật nghĩa của từ hiện có", "success");
        }
        return;
    }

    if (action === "delete") {
        const pathInfo = findTraversalPath(currentTree, targetWord);
        setTreeBadge("Bước 1/2: Cây trực quan sau khi xóa", "warn");
        await animatePath(pathInfo.path, HIGHLIGHT_STYLES.deletePath, token);
        setTreeBadge("Bước 2/2: Đồng bộ trên cây cổ điển", "warn");
        await animateOutlinePath(pathInfo.path, "delete", token);

        if (removedCount > 0) {
            setTreeBadge(`Đã xóa ${removedCount} node khỏi cây`, "warn");
        } else {
            setTreeBadge("Không có node nào bị xóa", "error");
        }
        return;
    }

    setTreeBadge("Cây đã đồng bộ với dữ liệu hiện tại", "info");
}

async function renderState(state, context = {}) {
    if (!state) {
        return;
    }

    const previousState = currentState;
    const oldCount = Number(previousState.entryCount || 0);
    currentState = state;

    entryCountEl.textContent = String(state.entryCount || 0);
    renderEntries(state.entries || []);
    treeStateEl.textContent = JSON.stringify(state.tree || {}, null, 2);

    try {
        await renderTreeWithAnimation(previousState.tree, state.tree || null, context);
    } catch {
        setTreeBadge("Không thể mô phỏng animation cây", "error");
    }

    const newCount = Number(state.entryCount || 0);
    if (newCount !== oldCount && context.action) {
        const delta = newCount - oldCount;
        const sign = delta > 0 ? `+${delta}` : `${delta}`;
        addHistory(`Số mục từ thay đổi ${sign} (${oldCount} -> ${newCount})`);
    }
}

async function parseJsonResponse(response) {
    try {
        return await response.json();
    } catch {
        return {};
    }
}

async function callApi({ url, method, payload, action, word }) {
    if (action === "add" || action === "delete" || action === "search") {
        jumpToTreePanel();
    }

    let res;
    let data = {};

    try {
        res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: payload ? JSON.stringify(payload) : undefined,
        });

        data = await parseJsonResponse(res);
        if (data.state) {
            await renderState(data.state, { action, word });
        }
    } catch {
        const networkMessage = "Không thể kết nối tới máy chủ";
        setMessage(networkMessage, "error");
        addHistory(`${action?.toUpperCase() || method} thất bại: ${networkMessage}`, "error");
        showActionToast(networkMessage, "error");
        return { ok: false, data: { message: networkMessage } };
    }

    if (!res.ok) {
        setMessage(data.message || "Có lỗi xảy ra", "error");
        addHistory(`${action?.toUpperCase() || method} thất bại: ${data.message || "Có lỗi xảy ra"}`, "error");
        if (action === "search") {
            showActionToast(`Tra cứu thất bại: ${data.message || "không tìm thấy"}`, "error");
        } else if (action === "add") {
            showActionToast(`Thêm thất bại: ${data.message || "có lỗi xảy ra"}`, "error");
        } else if (action === "delete") {
            showActionToast(`Xóa thất bại: ${data.message || "có lỗi xảy ra"}`, "error");
        }
        return { ok: false, data };
    }

    setMessage(data.message || "Thao tác thành công");
    addHistory(`${action?.toUpperCase() || method} thành công: ${data.message || "OK"}`);

    if (action === "add") {
        showActionToast(`Đã hoàn tất thao tác thêm: ${word || "mục từ"}`, "success");
    } else if (action === "delete") {
        showActionToast(`Đã hoàn tất thao tác xóa: ${word || "mục từ"}`, "delete");
    } else if (action === "search") {
        showActionToast(`Đã hoàn tất tra cứu: ${word || "mục từ"}`, "search");
    }

    return { ok: true, data };
}

function clearValue(id) {
    document.getElementById(id).value = "";
}

document.getElementById("add-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const word = normalizeWord(document.getElementById("add-word").value);
    const meaning = document.getElementById("add-meaning").value.trim();

    const result = await callApi({
        url: "/api/words",
        method: "POST",
        payload: { word, meaning },
        action: "add",
        word,
    });

    if (result.ok) {
        clearValue("add-word");
        clearValue("add-meaning");
    }
});

document.getElementById("delete-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const word = normalizeWord(document.getElementById("delete-word").value);
    const result = await callApi({
        url: `/api/words/${encodeURIComponent(word)}`,
        method: "DELETE",
        action: "delete",
        word,
    });

    if (result.ok) {
        clearValue("delete-word");
    }
});

document.getElementById("search-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const word = normalizeWord(document.getElementById("search-word").value);
    const result = await callApi({
        url: `/api/words/${encodeURIComponent(word)}`,
        method: "GET",
        action: "search",
        word,
    });

    if (!result.ok) {
        renderSearchNotFound(word);
        jumpToResultPanel();
        return;
    }

    renderSearchResult(result.data);
    jumpToResultPanel();
    clearValue("search-word");
});

async function refreshState() {
    const res = await fetch("/api/state");
    const data = await parseJsonResponse(res);
    if (!res.ok) {
        throw new Error(data.message || "Không thể tải trạng thái cây ban đầu");
    }
    await renderState(data, { action: "state" });
}

refreshState().catch(() => {
    setMessage("Không thể tải trạng thái cây ban đầu", "error");
    setTreeBadge("Không tải được dữ liệu cây", "error");
    addHistory("Không thể tải state ban đầu", "error");
});
