/**
 * Persos Ducz + armes + décor
 * PRIORITÉ : diagnostic si GLB ne chargent pas (file:// = bloqué)
 */
(function () {
  const MODELS = {
    player: 'models/Male/Swat.glb',
    lobby: 'models/Male/Casual_Hoodie.glb',
    botEnemy: [
      'models/Male/Punk.glb',
      'models/Female/Punk.glb',
      'models/Male/Worker.glb',
      'models/Female/Soldier.glb'
    ],
    botAlly: 'models/Female/Soldier.glb'
  };

  const GRIP = {
    Pistolet: { bone: ['Wrist.R', 'Hand.R'], pos: [0, 0.02, 0.04], rot: [-1.57, 0, 1.57], scale: 1.1 },
    Pompe: { bone: ['Wrist.R', 'Hand.R'], pos: [0.02, 0.03, 0.08], rot: [-1.57, 0.15, 1.57], scale: 1.0 },
    Fusil: { bone: ['Wrist.R', 'Hand.R'], pos: [0.02, 0.02, 0.1], rot: [-1.57, 0.1, 1.57], scale: 1.0 },
    Sniper: { bone: ['Wrist.R', 'Hand.R'], pos: [0.02, 0.03, 0.12], rot: [-1.57, 0.05, 1.57], scale: 1.05 },
    Roquette: { bone: ['Wrist.R', 'Hand.R'], pos: [0.04, 0.05, 0.1], rot: [-1.57, 0.2, 1.57], scale: 0.95 },
    Couteau: { bone: ['Wrist.R', 'Hand.R'], pos: [0, 0.02, 0.05], rot: [-1.57, 0, 1.57], scale: 1.2 }
  };

  function banner(msg, isErr) {
    let el = document.getElementById('charDiag');
    if (!el) {
      el = document.createElement('div');
      el.id = 'charDiag';
      el.style.cssText =
        'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;padding:12px 14px;font:13px/1.4 system-ui,sans-serif;border-radius:10px;max-height:40vh;overflow:auto;pointer-events:none';
      document.body.appendChild(el);
    }
    el.style.background = isErr ? 'rgba(120,20,40,.92)' : 'rgba(20,40,80,.9)';
    el.style.color = '#fff';
    el.textContent = msg;
  }

  function isFileProtocol() {
    return location.protocol === 'file:';
  }

  function safeClone(src) {
    if (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) return THREE.SkeletonUtils.clone(src);
    return src.clone(true);
  }

  function findBone(root, names) {
    let found = null;
    root.traverse(function (o) {
      if (found || !o.isBone) return;
      for (let i = 0; i < names.length; i++) {
        if (o.name === names[i] || o.name.indexOf(names[i]) >= 0) found = o;
      }
    });
    if (!found) {
      root.traverse(function (o) {
        if (found || !o.isBone) return;
        const n = o.name.toLowerCase();
        if ((n.indexOf('wrist') >= 0 || n.indexOf('hand') >= 0) && (n.indexOf('r') >= 0 || n.indexOf('right') >= 0)) found = o;
      });
    }
    return found;
  }

  function removeObj(o) {
    if (!o) return;
    if (o.parent) o.parent.remove(o);
    else if (typeof scene !== 'undefined' && scene) scene.remove(o);
  }

  const CharAnim = {
    ready: false,
    loading: false,
    cache: {},
    fails: 0,

    loadAll(done) {
      if (this.ready) {
        if (done) done();
        return;
      }
      if (this.loading) return;

      if (isFileProtocol()) {
        banner(
          'BLOCAGE : tu as ouvert index.html en double-clic (file://). Les modèles 3D (.glb) sont INTERDITS par le navigateur. Lance un serveur local : dans le dossier site, tape  python -m http.server 8080  puis ouvre http://localhost:8080',
          true
        );
        console.error('[CharAnim] file:// — GLB bloqués');
        return;
      }

      if (typeof THREE === 'undefined' || !THREE.GLTFLoader) {
        banner('GLTFLoader absent — vérifie que GLTFLoader.js est bien à côté de index.html', true);
        return;
      }

      this.loading = true;
      banner('Chargement des personnages 3D…', false);

      const urls = Array.from(new Set([MODELS.player, MODELS.lobby, MODELS.botAlly].concat(MODELS.botEnemy)));
      const loader = new THREE.GLTFLoader();
      const self = this;
      let left = urls.length;
      let ok = 0;

      urls.forEach(function (url) {
        loader.load(
          url,
          function (gltf) {
            const root = gltf.scene;
            root.userData.charGLB = true;
            root.userData.isTemplate = true;
            const clips = {};
            (gltf.animations || []).forEach(function (c) {
              clips[c.name] = c;
            });
            root.position.set(0, 0, 0);
            root.rotation.set(0, 0, 0);
            root.scale.set(1, 1, 1);
            root.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            box.getSize(size);
            if (size.y > 0.01) {
              root.scale.setScalar(1.7 / size.y);
              root.updateMatrixWorld(true);
              box = new THREE.Box3().setFromObject(root);
            }
            root.position.y = -box.min.y;
            root.updateMatrixWorld(true);
            self.cache[url] = { template: root, clips: clips };
            ok++;
            console.log('[CharAnim] OK', url);
            if (--left <= 0) finish();
          },
          undefined,
          function (err) {
            self.fails++;
            console.warn('[CharAnim] ÉCHEC', url, err);
            if (--left <= 0) finish();
          }
        );
      });

      function finish() {
        self.loading = false;
        if (ok > 0) {
          self.ready = true;
          banner('Persos 3D OK (' + ok + '). Active vue 3ᵉ personne pour voir ton corps.', false);
          setTimeout(function () {
            const el = document.getElementById('charDiag');
            if (el) el.style.opacity = '0.35';
          }, 5000);
          if (done) done();
        } else {
          banner(
            'Aucun modèle chargé. Vérifie que le dossier models/Male/ contient Swat.glb etc. et que tu es en http://localhost (pas file://). Échecs: ' +
              self.fails,
            true
          );
        }
      }
    },

    create(url) {
      const pack = this.cache[url];
      if (!pack) return null;
      const root = safeClone(pack.template);
      root.userData.charGLB = true;
      root.userData.isTemplate = false;
      root.userData.k1 = null;
      root.visible = true;
      root.position.set(0, 0, 0);
      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      Object.keys(pack.clips).forEach(function (n) {
        try {
          actions[n] = mixer.clipAction(pack.clips[n]);
        } catch (e) {}
      });
      const idle = actions.Idle ? 'Idle' : actions.Idle_Neutral ? 'Idle_Neutral' : null;
      if (idle) actions[idle].reset().setLoop(THREE.LoopRepeat, Infinity).play();
      return { root: root, mixer: mixer, actions: actions, current: idle || '', url: url };
    },

    play(rig, name, opts) {
      if (!rig || !rig.actions) return;
      opts = opts || {};
      if (!rig.actions[name]) {
        if (name === 'Idle' && rig.actions.Idle_Neutral) name = 'Idle_Neutral';
        else if (name === 'Run' && rig.actions.Walk) name = 'Walk';
        else return;
      }
      if (rig.current === name && !opts.force) return;
      const fade = opts.fade != null ? opts.fade : 0.15;
      const prev = rig.actions[rig.current];
      const next = rig.actions[name];
      if (prev && prev !== next) prev.fadeOut(fade);
      if (next) {
        next.reset().setEffectiveWeight(1).fadeIn(fade).play();
        if (opts.once) {
          next.setLoop(THREE.LoopOnce, 0);
          next.clampWhenFinished = true;
        } else next.setLoop(THREE.LoopRepeat, Infinity);
      }
      rig.current = name;
    },

    applyState(rig, st, dt) {
      if (!rig || !rig.mixer) return;
      if (st.dead) this.play(rig, 'Death', { once: true });
      else if (st.slide) this.play(rig, 'Roll', { once: true });
      else if (st.shoot && st.mv > 0.25) this.play(rig, 'Run_Shoot');
      else if (st.shoot) this.play(rig, st.aim ? 'Idle_Gun_Pointing' : 'Gun_Shoot', { once: !st.aim });
      else if (st.air) this.play(rig, st.mv > 0.15 ? 'Run' : 'Idle');
      else if (st.mv > 0.55) this.play(rig, 'Run');
      else if (st.mv > 0.12) this.play(rig, 'Walk');
      else this.play(rig, 'Idle');
      const a = rig.actions[rig.current];
      if (a && (rig.current === 'Walk' || rig.current === 'Run' || rig.current === 'Run_Shoot'))
        a.timeScale = 0.8 + Math.min(1, st.mv || 0) * 0.5;
      else if (a) a.timeScale = 1;
      rig.mixer.update(dt);
    }
  };
  window.CharAnim = CharAnim;

  function attachWeapon(rigRoot, weaponMesh, cat) {
    if (!rigRoot || !weaponMesh) return;
    const g = GRIP[cat] || GRIP.Fusil;
    const bone = findBone(rigRoot, g.bone);
    if (weaponMesh.parent) weaponMesh.parent.remove(weaponMesh);
    if (bone) {
      bone.add(weaponMesh);
      weaponMesh.position.set(g.pos[0], g.pos[1], g.pos[2]);
      weaponMesh.rotation.set(g.rot[0], g.rot[1], g.rot[2]);
      weaponMesh.scale.setScalar(g.scale);
    } else {
      rigRoot.add(weaponMesh);
      weaponMesh.position.set(0.28, 1.1, 0.28);
      weaponMesh.rotation.set(0, Math.PI, 0);
    }
  }

  /** Armes solides sans « trous » (override mkW) */
  function buildSolidWeapon(cat) {
    const g = new THREE.Group();
    const mat = function (c) {
      return new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    };
    const box = function (w, h, d, x, y, z, c) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
      m.position.set(x, y, z);
      g.add(m);
    };
    const cyl = function (r, h, x, y, z, c, rx) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), mat(c));
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      g.add(m);
    };
    if (cat === 'Pistolet') {
      box(0.05, 0.12, 0.22, 0, 0.04, 0, 0x2a2d32);
      box(0.04, 0.1, 0.08, 0, -0.06, 0.06, 0x1a1a1a);
      cyl(0.012, 0.14, 0, 0.05, -0.14, 0x555, Math.PI / 2);
    } else if (cat === 'Pompe') {
      // canon + pompe + crosse pleins
      cyl(0.028, 0.55, 0, 0.04, -0.05, 0x3a3a40, Math.PI / 2);
      box(0.06, 0.08, 0.28, 0, 0.02, 0.12, 0x4a4030);
      box(0.05, 0.1, 0.14, 0, -0.02, 0.28, 0x2a2018);
      box(0.04, 0.05, 0.12, 0, 0.0, -0.28, 0x222);
    } else if (cat === 'Fusil') {
      box(0.05, 0.08, 0.45, 0, 0.03, 0, 0x2a2d30);
      cyl(0.015, 0.35, 0, 0.04, -0.35, 0x111, Math.PI / 2);
      box(0.04, 0.12, 0.08, 0, -0.05, 0.1, 0x1a1a1a);
    } else if (cat === 'Sniper') {
      box(0.05, 0.07, 0.55, 0, 0.03, 0, 0x2a2d30);
      cyl(0.012, 0.45, 0, 0.04, -0.4, 0x111, Math.PI / 2);
      box(0.04, 0.05, 0.12, 0, 0.1, 0.05, 0x222);
      box(0.04, 0.12, 0.08, 0, -0.05, 0.15, 0x1a1a1a);
    } else if (cat === 'Roquette') {
      cyl(0.06, 0.55, 0, 0.05, 0, 0x4a5a3a, Math.PI / 2);
      cyl(0.08, 0.12, 0, 0.05, 0.28, 0x333, Math.PI / 2);
      box(0.04, 0.1, 0.06, 0, -0.05, 0.05, 0x222);
    } else {
      // couteau
      box(0.03, 0.012, 0.22, 0, 0.02, -0.05, 0xb8bec4);
      box(0.035, 0.04, 0.08, 0, 0.0, 0.08, 0x3a2a1a);
    }
    g.traverse(function (o) {
      if (o.isMesh) o.castShadow = true;
    });
    return g;
  }

  function patchWeapons() {
    if (window.__wepSolid) return;
    window.__wepSolid = true;

    window.mkW = function (i) {
      let cat = 'Fusil';
      try {
        if (typeof WD !== 'undefined' && WD[i]) cat = WD[i].cat;
        else if (typeof catOf === 'function') cat = catOf(i);
      } catch (e) {}
      return buildSolidWeapon(cat);
    };

    window.holdW = function (c, id) {
      const w = mkW(id);
      const cat = typeof WD !== 'undefined' && WD[id] ? WD[id].cat : 'Fusil';
      if (c && c.userData && c.userData.charGLB) attachWeapon(c, w, cat);
      else {
        w.position.set(0.22, 1.15, 0.35);
        w.rotation.set(0, Math.PI, 0);
        c.add(w);
      }
      return w;
    };

    if (typeof setW === 'function') {
      const setW0 = setW;
      window.setW = function () {
        setW0();
        if (window.pm && window.pm.userData && window.pm.userData.charGLB && window.pmw) {
          const id = inv && inv[ci] ? inv[ci].w : CFG.kn;
          const cat = WD[id] ? WD[id].cat : 'Fusil';
          attachWeapon(window.pm, window.pmw, cat);
        }
      };
    }
  }

  function swapPlayer() {
    if (!CharAnim.ready || typeof scene === 'undefined') return;
    const rig = CharAnim.create(MODELS.player);
    if (!rig) return;
    if (window.pm) removeObj(window.pm);
    if (window._playerRig && window._playerRig.root) removeObj(window._playerRig.root);
    window.pm = rig.root;
    window._playerRig = rig;
    scene.add(rig.root);
    pm.visible = typeof CFG !== 'undefined' ? !!CFG.tp : true;
    pm.userData.k1 = null;
    try {
      if (typeof setW === 'function') setW();
    } catch (e) {}
  }

  function swapBots() {
    if (!CharAnim.ready || typeof bots === 'undefined') return;
    bots.forEach(function (b, i) {
      if (b._rig && b.m === b._rig.root) return;
      const ally = typeof MODE !== 'undefined' && MODE && b.team === 0;
      const url = ally ? MODELS.botAlly : MODELS.botEnemy[i % MODELS.botEnemy.length];
      const rig = CharAnim.create(url);
      if (!rig) return;
      if (b.m) removeObj(b.m);
      b.m = rig.root;
      b._rig = rig;
      b.m.userData.k1 = null;
      scene.add(b.m);
      b.m.position.set(b.x, b.y || 0, b.z);
    });
  }

  function swapLobby() {
    if (!CharAnim.ready || typeof lb === 'undefined' || !lb) return;
    const rig = CharAnim.create(MODELS.lobby);
    if (!rig) return;
    if (typeof lch !== 'undefined' && lch) removeObj(lch);
    window.lch = rig.root;
    window._lobbyRig = rig;
    lb.add(rig.root);
    CharAnim.play(rig, 'Idle');
  }

  function patchTick() {
    if (window.__charTickV5) return;
    window.__charTickV5 = true;
    const prev = window.animTick;
    window.animTick = function (dt) {
      if (typeof prev === 'function') {
        try {
          prev(dt);
        } catch (e) {}
      }
      if (!CharAnim.ready) return;
      if (window._lobbyRig && (!window.run || window.phase === 'menu')) window._lobbyRig.mixer.update(dt);
      if (window._playerRig && window.pm === window._playerRig.root && typeof P !== 'undefined' && P) {
        const mv = Math.hypot(typeof jx === 'number' ? jx : 0, typeof jy === 'number' ? jy : 0);
        const air =
          typeof phase !== 'undefined' &&
          phase === 'play' &&
          typeof groundAt === 'function' &&
          P.y > groundAt(P.x, P.z, P.y) + 0.12;
        CharAnim.applyState(
          window._playerRig,
          {
            mv: mv,
            air: air,
            slide: typeof sliding !== 'undefined' && sliding,
            dead: P.hp <= 0,
            shoot: typeof fh !== 'undefined' && fh,
            aim: typeof aiming !== 'undefined' && aiming
          },
          dt
        );
        pm.position.set(P.x, P.y, P.z);
        pm.rotation.set(0, P.yaw + Math.PI, 0);
        if (pm.userData) pm.userData.k1 = null;
      }
      if (typeof bots !== 'undefined') {
        bots.forEach(function (b) {
          if (!b._rig || b.m !== b._rig.root) return;
          const sp = b._v != null ? Math.min(1, b._v / 4.5) : 0;
          CharAnim.applyState(b._rig, { mv: sp, dead: b.hp <= 0, shoot: !!b.mz }, dt);
          b.m.position.set(b.x, b.y || 0, b.z);
          if (b.yaw != null) b.m.rotation.y = b.yaw + Math.PI;
          else if (b.tg && P) b.m.rotation.y = Math.atan2(P.x - b.x, P.z - b.z) + Math.PI;
          if (b.m.userData) b.m.userData.k1 = null;
        });
      }
    };
  }

  function patchStart() {
    if (window.__charStartV5 || typeof start !== 'function') return;
    window.__charStartV5 = true;
    const s0 = start;
    window.start = function () {
      s0.apply(this, arguments);
      [150, 500, 1200, 2500].forEach(function (ms) {
        setTimeout(function () {
          if (!CharAnim.ready) return;
          swapPlayer();
          swapBots();
        }, ms);
      });
    };
  }

  function boot() {
    if (typeof THREE === 'undefined' || !THREE.GLTFLoader) {
      setTimeout(boot, 300);
      return;
    }
    patchWeapons();
    patchTick();
    patchStart();
    CharAnim.loadAll(function () {
      swapLobby();
      patchStart();
      patchWeapons();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
