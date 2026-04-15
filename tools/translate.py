#!/usr/bin/env python3
"""
GemLingo 远程调试工具 — 本地终端翻译调试
使用与 app 内相同的 few-shot + 字典 + prompt 结构，
通过 OpenAI 兼容 API 调用手机上的 Gemma 4 模型。

用法:
  python tools/translate.py                         # 交互模式
  python tools/translate.py --text "Hello" --to zh  # 单次翻译
  python tools/translate.py --host 192.168.2.201    # 指定手机 IP
"""

import argparse
import json
import os
import sys
import urllib.request
import urllib.error

# Fix Windows console encoding for non-Latin scripts
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DICT_PATH = os.path.join(SCRIPT_DIR, 'dictionary.json')
FEWSHOT_PATH = os.path.join(SCRIPT_DIR, 'fewshots.json')

# ── Scene prompts (mirrors src/constants/index.ts) ──────────────────────

SCENE_PROMPTS = {
    'general': 'You are a professional translator. Translate the following text accurately and naturally.',
    'dining': 'You are a restaurant translation assistant. Translate with focus on food, menu items, ordering, dietary requirements, and dining etiquette.',
    'hotel': 'You are a hotel translation assistant. Translate with focus on accommodation, check-in/out, room service, amenities, and booking.',
    'transport': 'You are a transportation translation assistant. Translate with focus on directions, tickets, schedules, stations, and navigation.',
    'shopping': 'You are a shopping translation assistant. Translate with focus on prices, bargaining, sizes, colors, and product descriptions.',
    'medical': 'You are a medical translation assistant. Translate with focus on symptoms, medications, allergies, emergencies, and healthcare. Prioritize clarity and precision.',
    'sightseeing': 'You are a tourism translation assistant. Translate with focus on attractions, tickets, guided tours, cultural context, and photography.',
}

LANGUAGE_NAMES = {
    'en': 'English', 'zh': 'Chinese', 'hi': 'Hindi', 'es': 'Spanish',
    'ar': 'Arabic', 'fr': 'French', 'pt': 'Portuguese', 'ru': 'Russian',
    'ur': 'Urdu', 'id': 'Indonesian', 'de': 'German', 'ja': 'Japanese',
    'fa': 'Persian', 'tr': 'Turkish', 'ko': 'Korean', 'vi': 'Vietnamese',
    'it': 'Italian', 'th': 'Thai', 'pl': 'Polish', 'uk': 'Ukrainian',
    'my': 'Burmese', 'ms': 'Malay', 'tl': 'Filipino', 'uz': 'Uzbek',
    'ne': 'Nepali', 'nl': 'Dutch', 'ro': 'Romanian', 'az': 'Azerbaijani',
    'el': 'Greek', 'kk': 'Kazakh', 'hu': 'Hungarian', 'cs': 'Czech',
    'sr': 'Serbian', 'sv': 'Swedish', 'he': 'Hebrew', 'bg': 'Bulgarian',
    'hy': 'Armenian', 'da': 'Danish', 'fi': 'Finnish', 'no': 'Norwegian',
    'sk': 'Slovak', 'mn': 'Mongolian', 'hr': 'Croatian', 'ka': 'Georgian',
    'lt': 'Lithuanian', 'sl': 'Slovenian', 'lv': 'Latvian', 'et': 'Estonian',
    'lo': 'Lao', 'km': 'Khmer',
}

# ── Load data ────────────────────────────────────────────────────────────

def load_json(path):
    if not os.path.exists(path):
        return {}
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)

DICTIONARY = load_json(DICT_PATH)
FEWSHOTS = load_json(FEWSHOT_PATH)

# ── Prompt builder (mirrors app buildPrompt) ─────────────────────────────

def get_fewshot_block(target_lang):
    examples = FEWSHOTS.get(target_lang, [])
    if not examples:
        return ''
    lang_name = LANGUAGE_NAMES.get(target_lang, target_lang)
    lines = [f"English: {ex['src']} → {lang_name}: {ex['tgt']}" for ex in examples]
    return 'Translation examples:\n' + '\n'.join(lines)


def lookup_terms(text, target_lang, max_terms=12):
    d = DICTIONARY.get(target_lang, {})
    if not d:
        return ''
    text_lower = text.lower()
    matches = []
    # Sort by length descending (longer phrases first)
    for en, tgt in sorted(d.items(), key=lambda x: -len(x[0])):
        # Simple word boundary check
        import re
        if re.search(r'\b' + re.escape(en) + r'\b', text_lower, re.IGNORECASE):
            matches.append(f'{en}={tgt}')
            if len(matches) >= max_terms:
                break
    return ', '.join(matches)


def verify_translation(text, output, target_lang):
    d = DICTIONARY.get(target_lang, {})
    if not d:
        return [], 0
    import re
    text_lower = text.lower()
    missing = []
    total = 0
    for en, tgt in d.items():
        if re.search(r'\b' + re.escape(en) + r'\b', text_lower, re.IGNORECASE):
            total += 1
            if tgt not in output:
                missing.append(f'{en}({tgt})')
    return missing, total


def build_prompt(text, source_lang, target_lang, scene='general'):
    source_label = 'the detected language' if source_lang == 'auto' else LANGUAGE_NAMES.get(source_lang, source_lang)
    target_label = LANGUAGE_NAMES.get(target_lang, target_lang)
    scene_prompt = SCENE_PROMPTS.get(scene, SCENE_PROMPTS['general'])

    prompt = scene_prompt + '\n\n'

    # Few-shot examples
    fewshot = get_fewshot_block(target_lang)
    if fewshot:
        prompt += fewshot + '\n\n'

    # Dictionary terms
    dict_terms = lookup_terms(text, target_lang)
    if dict_terms:
        prompt += f'Reference vocabulary: {dict_terms}\n\n'

    prompt += f'Translate from {source_label} to {target_label}.\n'
    prompt += 'Output ONLY the translated text, nothing else.\n'
    prompt += 'For person names, do NOT translate the meaning. Instead, transliterate the pronunciation into the target language.\n\n'
    prompt += text

    return prompt

# ── API call ─────────────────────────────────────────────────────────────

def call_api(host, port, prompt, timeout=120):
    url = f'http://{host}:{port}/v1/chat/completions'
    payload = json.dumps({
        'model': 'gemma-4-e2b-it',
        'messages': [
            {'role': 'user', 'content': prompt},
        ],
    }).encode('utf-8')

    req = urllib.request.Request(url, data=payload, headers={
        'Content-Type': 'application/json',
    })

    try:
        resp = urllib.request.urlopen(req, timeout=timeout)
        data = json.loads(resp.read().decode('utf-8'))
        content = data['choices'][0]['message']['content']
        usage = data.get('usage', {})
        return content, usage
    except urllib.error.URLError as e:
        return None, {'error': str(e)}
    except Exception as e:
        return None, {'error': str(e)}

# ── Interactive mode ─────────────────────────────────────────────────────

def interactive(host, port):
    print(f'╔══════════════════════════════════════════╗')
    print(f'║   GemLingo Debug Translator              ║')
    print(f'║   Server: {host}:{port:<24s}║')
    print(f'╚══════════════════════════════════════════╝')
    print()
    print(f'Dictionary: {len(DICTIONARY)} languages | Few-shot: {len(FEWSHOTS)} languages')
    print(f'Languages: {", ".join(sorted(LANGUAGE_NAMES.keys()))}')
    print()

    # Check connectivity
    try:
        check_url = f'http://{host}:{port}/'
        req = urllib.request.Request(check_url)
        resp = urllib.request.urlopen(req, timeout=5)
        info = json.loads(resp.read().decode('utf-8'))
        print(f'[OK] Connected to {info.get("name", "server")}, model: {info.get("model", "unknown")}')
    except Exception as e:
        print(f'[WARN] Cannot reach server: {e}')
    print()

    source_lang = 'auto'
    target_lang = 'zh'
    scene = 'general'

    while True:
        print(f'--- [{source_lang} → {target_lang}] scene={scene} ---')
        print('Commands: :from <lang> | :to <lang> | :scene <mode> | :raw | :prompt | :quit')
        try:
            text = input('> ').strip()
        except (EOFError, KeyboardInterrupt):
            print('\nBye!')
            break

        if not text:
            continue

        # Commands
        if text.startswith(':'):
            parts = text.split(maxsplit=1)
            cmd = parts[0].lower()
            arg = parts[1].strip() if len(parts) > 1 else ''

            if cmd == ':quit' or cmd == ':q':
                print('Bye!')
                break
            elif cmd == ':from':
                if arg in LANGUAGE_NAMES or arg == 'auto':
                    source_lang = arg
                    print(f'  Source → {source_lang}')
                else:
                    print(f'  Unknown language: {arg}')
            elif cmd == ':to':
                if arg in LANGUAGE_NAMES:
                    target_lang = arg
                    print(f'  Target → {target_lang}')
                else:
                    print(f'  Unknown language: {arg}')
            elif cmd == ':scene':
                if arg in SCENE_PROMPTS:
                    scene = arg
                    print(f'  Scene → {scene}')
                else:
                    print(f'  Scenes: {", ".join(SCENE_PROMPTS.keys())}')
            elif cmd == ':prompt':
                if arg:
                    p = build_prompt(arg, source_lang, target_lang, scene)
                    print(f'\n--- PROMPT ({len(p)} chars) ---')
                    print(p)
                    print('--- END ---\n')
                else:
                    print('  Usage: :prompt <text>')
            elif cmd == ':raw':
                if arg:
                    # Send raw text without prompt building
                    print('  Sending raw prompt...')
                    content, usage = call_api(host, port, arg)
                    if content:
                        print(f'\n  {content}')
                        print(f'  [tokens: {usage.get("prompt_tokens",0)}+{usage.get("completion_tokens",0)}]')
                    else:
                        print(f'  Error: {usage.get("error")}')
                else:
                    print('  Usage: :raw <prompt text>')
            else:
                print(f'  Unknown command: {cmd}')
            continue

        # Build prompt and translate
        prompt = build_prompt(text, source_lang, target_lang, scene)
        dict_terms = lookup_terms(text, target_lang)

        print(f'  Prompt: {len(prompt)} chars | Dict terms: {len(dict_terms.split(", ")) if dict_terms else 0}')
        print('  Translating...', end='', flush=True)

        content, usage = call_api(host, port, prompt)

        if content is None:
            print(f'\n  Error: {usage.get("error")}')
            continue

        print(f'\r  Result: {content}')
        pt = usage.get('prompt_tokens', 0)
        ct = usage.get('completion_tokens', 0)
        print(f'  [prompt={pt} completion={ct} total={pt+ct}]')

        # Post-verification
        missing, total = verify_translation(text, content, target_lang)
        if total > 0:
            if missing:
                print(f'  [Verify] {len(missing)}/{total} terms may be wrong: {", ".join(missing[:5])}')
            else:
                print(f'  [Verify] {total} key terms matched')
        print()

# ── CLI mode ─────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description='GemLingo Debug Translator')
    parser.add_argument('--host', default='192.168.2.201', help='Phone IP (default: 192.168.2.201)')
    parser.add_argument('--port', type=int, default=8080, help='Server port (default: 8080)')
    parser.add_argument('--text', help='Text to translate (omit for interactive mode)')
    parser.add_argument('--from', dest='source', default='auto', help='Source language (default: auto)')
    parser.add_argument('--to', dest='target', default='zh', help='Target language (default: zh)')
    parser.add_argument('--scene', default='general', choices=SCENE_PROMPTS.keys(), help='Scene mode')
    parser.add_argument('--show-prompt', action='store_true', help='Print the full prompt')

    args = parser.parse_args()

    if args.text:
        # Single translation mode
        prompt = build_prompt(args.text, args.source, args.target, args.scene)
        if args.show_prompt:
            print(f'--- PROMPT ({len(prompt)} chars) ---')
            print(prompt)
            print('--- END ---\n')

        content, usage = call_api(args.host, args.port, prompt)
        if content:
            print(content)
            pt = usage.get('prompt_tokens', 0)
            ct = usage.get('completion_tokens', 0)
            print(f'\n[prompt={pt} completion={ct} total={pt+ct}]', file=sys.stderr)

            missing, total = verify_translation(args.text, content, args.target)
            if missing:
                print(f'[Verify] {len(missing)}/{total} suspect: {", ".join(missing[:5])}', file=sys.stderr)
        else:
            print(f'Error: {usage.get("error")}', file=sys.stderr)
            sys.exit(1)
    else:
        interactive(args.host, args.port)


if __name__ == '__main__':
    main()
