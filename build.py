"""Build app/ from src/, kernel/, fonts/ and ml/model.json. Needs only Python 3."""
import base64, glob, os, shutil
R = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(R, 'app'); os.makedirs(A, exist_ok=True)
read = lambda *p: open(os.path.join(R, *p), encoding='utf8').read()
def write(name, text): open(os.path.join(A, name), 'w', encoding='utf8', newline='\n').write(text)
face = lambda name, w: f'@font-face{{font-family:"{name}";src:url(data:font/woff2;base64,{base64.b64encode(open(os.path.join(R, "fonts", name.lower() + ".woff2"), "rb").read()).decode()}) format("woff2");font-weight:{w};font-display:swap}}\n'
fonts = '/* Gabarito and Figtree, embedded for offline use. Both SIL Open Font License 1.1. */\n' + face('Gabarito', '400 900') + face('Figtree', '300 900')
js = '\n'.join(open(p, encoding='utf8').read() for p in sorted(glob.glob(os.path.join(R, 'src', '[0-9][0-9]-*.js'))))
js = js.replace('__CHIPS__', read('kernel', 'devices.json')).replace('__MODEL__', read('ml', 'model.json'))
write('q-os.html', read('src', 'index.html').replace('/*FONTS*/', fonts).replace('/*CSS*/', read('src', 'style.css')).replace('/*JS*/', js))
write('qos.js', "'use strict';\n" + read('src', '07-sim.js') + '\n' + read('kernel', 'kernel.js'))
shutil.copy(os.path.join(R, 'kernel', 'devices.json'), A); print('Built app/', os.path.getsize(os.path.join(A, 'q-os.html')) // 1024, 'KB')
