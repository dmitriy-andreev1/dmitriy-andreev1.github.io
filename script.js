function drawCourse(canvas) {
    const context = canvas.getContext('2d');
    const courseNumber = Number(canvas.previousElementSibling.value);
    context.fillStyle = '#164087';
    for (let index = 0; index < courseNumber; index += 1) {
        context.fillRect(index * 11, 0, 8, 10);
    }
}

function initFeedback(form) {
    const result = form.querySelector('#result');
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        result.value = 'Форма заполнена.';
    });
    form.addEventListener('input', () => {
        result.value = '';
    });
    form.querySelector('button').disabled = false;
}

function initMap(target) {
    const status = target.querySelector('#map-status');
    const openLayers = window.ol;
    if (!openLayers) {
        status.textContent = 'Карта недоступна. Адрес можно открыть по ссылке выше.';
        return;
    }

    const center = openLayers.proj.fromLonLat([37.4098, 55.8035]);
    const source = new openLayers.source.OSM({ maxZoom: 19 });
    const pin = new openLayers.Feature(new openLayers.geom.Point(center));
    pin.setStyle(new openLayers.style.Style({
        image: new openLayers.style.Circle({
            radius: 8,
            fill: new openLayers.style.Fill({ color: '#14365d' }),
            stroke: new openLayers.style.Stroke({ color: '#fff', width: 3 })
        })
    }));

    source.once('tileloadend', () => {
        status.hidden = true;
    });
    source.on('tileloaderror', () => {
        status.textContent = 'Подложка карты недоступна.';
    });

    new openLayers.Map({
        target,
        layers: [
            new openLayers.layer.Tile({ source }),
            new openLayers.layer.Vector({
                source: new openLayers.source.Vector({ features: [pin] })
            })
        ],
        view: new openLayers.View({ center, zoom: 16, maxZoom: 19 })
    });
}

function getReply(message) {
    const topics = [
        {
            keywords: /вшэ|вышк|миэм|строгин|уч[её]б|университет|математик|курс/iu,
            replies: [
                'Я учусь на четвёртом курсе прикладной математики.',
                'В математике мне нравится искать простые решения сложных задач.',
                'На карте отмечен МИЭМ в Строгине, на Таллинской улице, 34.'
            ]
        },
        {
            keywords: /покер/iu,
            replies: [
                'В спортивном покере мне интереснее всего разбирать решения в раздачах.',
                'Какую раздачу тебе было бы интересно обсудить?'
            ]
        },
        {
            keywords: /формул|гонк|гонок|(?:^|\W)[fф][ -]?1(?!\d)/iu,
            replies: [
                'В Формуле-1 мне интересно следить за стратегией пит-стопов.',
                'А за какую команду в Формуле-1 ты болеешь?'
            ]
        },
        {
            keywords: /(?:^|[^а-яё])зал(?:[аеуы]|ом)?(?![а-яё])|тренир/iu,
            replies: [
                'В свободное время люблю ходить в зал.',
                'А какие тренировки тебе нравятся?'
            ]
        },
        {
            keywords: /лего|lego/iu,
            replies: [
                'В Лего мне нравится сам процесс сборки.',
                'Какой набор Лего ты бы собрал?'
            ]
        }
    ];
    const replies = topics.filter((topic) => topic.keywords.test(message))
        .flatMap((topic) => topic.replies);

    if (replies.length === 0) {
        return 'Можешь спросить меня про ВШЭ, покер, Формулу-1, зал или Лего.';
    }
    return replies[Math.floor(Math.random() * replies.length)];
}

function appendMessage(log, author, content) {
    const bubble = document.createElement('p');
    bubble.className = 'chat-bubble';
    if (author === 'Вы') {
        bubble.classList.add('chat-bubble-own');
    }
    const name = document.createElement('strong');
    name.textContent = author;
    bubble.append(name, content);
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
}

function initVoice(button, status, log) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        status.textContent = 'Запись с микрофона недоступна в этом браузере.';
        return;
    }

    let recorder;
    button.disabled = false;
    button.addEventListener('click', async () => {
        button.disabled = true;
        if (recorder?.state === 'recording') {
            recorder.stop();
            return;
        }

        let stream;
        try {
            status.textContent = 'Ожидаем разрешение на доступ к микрофону…';
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            recorder = new MediaRecorder(stream);
            const chunks = [];
            let failed = false;
            let limit;

            recorder.addEventListener('dataavailable', (event) => {
                if (event.data.size) {
                    chunks.push(event.data);
                }
            });
            recorder.addEventListener('error', () => {
                failed = true;
            });
            recorder.addEventListener('stop', () => {
                clearTimeout(limit);
                stream.getTracks().forEach((track) => track.stop());
                button.textContent = 'Записать голосовое';
                button.disabled = false;
                if (failed || chunks.length === 0) {
                    status.textContent = 'Запись не получилась. Попробуйте ещё раз.';
                    return;
                }

                const clip = new Blob(chunks, { type: chunks[0].type || recorder.mimeType });
                const audio = document.createElement('audio');
                audio.controls = true;
                audio.preload = 'metadata';
                audio.setAttribute('aria-label', 'Ваше голосовое сообщение');
                audio.src = URL.createObjectURL(clip);
                appendMessage(log, 'Вы', audio);
                appendMessage(log, 'Дмитрий · автоответ', 'Голосовое появилось в чате.');
                status.textContent = '';
            }, { once: true });

            recorder.start();
            limit = setTimeout(() => {
                if (recorder.state === 'recording') {
                    button.disabled = true;
                    recorder.stop();
                }
            }, 60000);
            button.textContent = 'Остановить и отправить';
            button.disabled = false;
            status.textContent = 'Идёт запись. Максимум 60 секунд.';
        } catch (error) {
            stream?.getTracks().forEach((track) => track.stop());
            button.disabled = false;
            status.textContent = error.name === 'NotAllowedError'
                ? 'Разрешите доступ к микрофону в браузере и попробуйте снова.'
                : 'Не удалось начать запись. Проверьте подключение микрофона.';
        }
    });
}

function initChat(form) {
    const input = form.querySelector('#chat-message');
    const log = document.querySelector('#chat-log');

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const message = input.value.trim();
        if (message) {
            appendMessage(log, 'Вы', message);
            appendMessage(log, 'Дмитрий · автоответ', getReply(message));
        }
        input.value = '';
        input.focus();
    });
    form.querySelector('button[type="submit"]').disabled = false;
    initVoice(form.querySelector('#voice-button'), form.querySelector('#voice-status'), log);
}

window.onload = () => {
    const course = document.querySelector('canvas#course');
    if (course) {
        drawCourse(course);
    }
    const chat = document.querySelector('#chat-form');
    if (chat) {
        initChat(chat);
        initMap(document.querySelector('#campus-map'));
    }
    const feedback = document.querySelector('#feedback-form');
    if (feedback) {
        initFeedback(feedback);
    }
};
