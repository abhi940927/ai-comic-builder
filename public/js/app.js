document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-chat');
    const chatHistory = document.getElementById('chat-history');
    
    const drawer = document.getElementById('generation-drawer');
    const dragHandle = document.querySelector('.drawer-drag-handle');
    const btnGenerate = document.getElementById('btn-generate-panel');
    const panelPrompt = document.getElementById('panel-prompt');
    const panelStyle = document.getElementById('panel-style');
    const panelRatio = document.getElementById('panel-ratio');
    const comicGrid = document.getElementById('comic-grid');
    const btnAddPanel = document.getElementById('btn-add-panel');
    
    // --- State ---
    let conversation = [];

    // --- UI Interactions ---
    const toggleDrawer = () => drawer.classList.toggle('collapsed');
    
    dragHandle.addEventListener('click', toggleDrawer);
    
    // Clicking the drawer itself when it's collapsed should open it
    drawer.addEventListener('click', (e) => {
        if(drawer.classList.contains('collapsed') && e.target !== dragHandle) {
            drawer.classList.remove('collapsed');
            panelPrompt.focus();
        }
    });

    btnAddPanel.addEventListener('click', () => {
        if (drawer.classList.contains('collapsed')) {
            drawer.classList.remove('collapsed');
        }
        panelPrompt.focus();
    });

    // --- Chat Logic ---
    const addMessage = (text, type = 'rx') => {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${type} markdown-body`;
        
        if (type === 'rx' && typeof marked !== 'undefined') {
            msgDiv.innerHTML = marked.parse(text);
        } else {
            msgDiv.textContent = text;
        }
        
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    };

    const addLoadingDots = () => {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message rx loading-indicator`;
        msgDiv.innerHTML = `<div class="loading-dots"><span></span><span></span><span></span></div>`;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
        return msgDiv;
    };

    const handleChat = async () => {
        const text = chatInput.value.trim();
        if (!text) return;
        
        addMessage(text, 'tx');
        chatInput.value = '';
        conversation.push({ role: "user", content: text });
        
        const loader = addLoadingDots();
        
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: conversation, context: 'plot' })
            });
            
            if (!response.ok) throw new Error("API failed");
            
            const data = await response.json();
            // Data could come in different formats depending on how Pollinations relays the OpenAI response
            let aiText = "Sorry, I couldn't process that.";
            
            if(data.reply) {
                // Determine format
                if(typeof data.reply === 'string') {
                    aiText = data.reply;
                } else if(data.reply.choices && data.reply.choices[0] && data.reply.choices[0].message) {
                    aiText = data.reply.choices[0].message.content;
                } else {
                    aiText = JSON.stringify(data.reply);
                }
            }
            
            loader.remove();
            addMessage(aiText, 'rx');
            conversation.push({ role: "assistant", content: aiText });
            
        } catch (err) {
            console.error(err);
            loader.remove();
            addMessage('Error: Connection to AI Text endpoint failed.', 'rx');
        }
    };

    sendBtn.addEventListener('click', handleChat);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleChat();
    });

    // --- Image Generation Logic ---
    const getRatioStyle = (ratioType) => {
        if (ratioType === 'landscape') return '16 / 9';
        if (ratioType === 'portrait') return '9 / 16';
        return '1 / 1';
    };

    const createSkeletonPanel = (ratioType) => {
        const panel = document.createElement('div');
        panel.className = 'panel';
        
        const skeleton = document.createElement('div');
        skeleton.className = 'skeleton-image';
        skeleton.style.aspectRatio = getRatioStyle(ratioType);
        skeleton.innerHTML = '<i class="fa-solid fa-paintbrush"></i>';
        
        panel.appendChild(skeleton);
        comicGrid.appendChild(panel);
        panel.scrollIntoView({ behavior: 'smooth', block: 'end' });
        return panel;
    };

    const populatePanel = (panel, imgUrl, ratioType) => {
        panel.innerHTML = ''; // remove skeleton
        
        const img = document.createElement('img');
        img.src = imgUrl;
        img.style.aspectRatio = getRatioStyle(ratioType);
        
        // overlay and actions
        const overlay = document.createElement('div');
        overlay.className = 'panel-overlay';
        
        const controls = document.createElement('div');
        controls.className = 'panel-controls';
        
        // Download button
        const dlBtn = document.createElement('button');
        dlBtn.innerHTML = '<i class="fa-solid fa-download"></i>';
        dlBtn.title = 'Download Panel';
        dlBtn.addEventListener('click', () => {
            const a = document.createElement('a');
            a.href = imgUrl;
            a.download = `comic-panel-${Date.now()}.jpg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        });
        
        // Delete button
        const delBtn = document.createElement('button');
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
        delBtn.title = 'Delete Panel';
        delBtn.addEventListener('click', () => {
            panel.style.transform = "scale(0)";
            panel.style.opacity = "0";
            setTimeout(() => panel.remove(), 300);
        });
        
        controls.appendChild(dlBtn);
        controls.appendChild(delBtn);
        overlay.appendChild(controls);
        
        panel.appendChild(img);
        panel.appendChild(overlay);
    };

    const handleGenerate = async () => {
        const prompt = panelPrompt.value.trim();
        const style = panelStyle.value;
        const ratioType = panelRatio.value;
        
        if (!prompt) {
            alert('Please enter a description for the panel.');
            return;
        }
        
        // close the drawer so they can see the magic happen
        drawer.classList.add('collapsed');
        
        // build dimensions
        const dimensions = {
            square: { w: 1024, h: 1024 },
            landscape: { w: 1280, h: 720 },
            portrait: { w: 720, h: 1280 }
        };
        const dim = dimensions[ratioType];
        
        const fullPrompt = `${prompt}, ${style}`;
        
        // place a loading skeleton placeholder immediately
        const panelEl = createSkeletonPanel(ratioType);
        
        // optionally, we can clear the prompt value if we want a fresh start
        // panelPrompt.value = '';
        
        try {
            const res = await fetch('/api/generate-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    prompt: fullPrompt, 
                    width: dim.w, 
                    height: dim.h 
                })
            });

            if (!res.ok) throw new Error("Image gen failed");
            const blob = await res.blob();
            const localUrl = URL.createObjectURL(blob);
            
            // To prevent a jagged paint, load the image fully before populating
            await new Promise((resolve, reject) => {
                const imgTarget = new Image();
                imgTarget.onload = () => {
                    populatePanel(panelEl, localUrl, ratioType);
                    resolve();
                };
                imgTarget.onerror = () => {
                    reject(new Error("Failed to load local image blob"));
                };
                // Initiate loading
                imgTarget.src = localUrl;
            });
            
            
        } catch(error) {
            console.error(error);
            panelEl.remove(); // remove skeleton
            alert("Failed to generate panel. Please try again.");
            drawer.classList.remove('collapsed');
        }
    };

    btnGenerate.addEventListener('click', handleGenerate);
});
