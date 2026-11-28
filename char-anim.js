/**
 * Arène Royale — personnages KinemIQ (CC0) + animations FBX
 * Remplace les cubes procéduraux quand les assets sont chargés.
 */
(function () {
  const BASE = 'models/';
  const ANIM_DIR = BASE + 'anims/';
  const MANNEQUIN = BASE + 'KinemIQ_Mannequin.fbx';

  const ANIM_FILES = {
    idle: 'Idle_relaxed.fbx',
    walk: 'Walk_forwards.fbx',
    run: 'Run_jog_forwards.fbx',
    sprint: 'Run_sprint.fbx',
    crouchIdle: 'Idle_crouching.fbx',
    crouchWalk: 'Walk_crouched_forwards.fbx',
    jump: 'Jump_in_the_air.fbx',
    jumpStart: 'Jump_take_off.fbx',
    jumpLand: 'Jump_landing.fbx',
    death: 'Death_fall_backwards.fbx',
    dodge: 'Dodge_roll.fbx',
    hit: 'Hit_knockback.fbx'
  };

  const CharAnim = {
    ready: false,
    loading: false,
    error: null,
    template: null,
    clips: {},
    scale: 0.01, // FBX KinemIQ / Quaternius souvent en cm
    yOffset: 0,

    load(onDone) {
      if (this.ready || this.loading) {
        if (this.ready && onDone) onDone();
        return;
      }
      if (typeof THREE === 'undefined' || typeof THREE.FBXLoader === 'undefined') {
        this.error = 'FBXLoader manquant';
        console.warn('[CharAnim]', this.error);
        return;
      }
      this.loading = true;
      const loader = new THREE.FBXLoader();
      const self = this;

      loader.load(
        MANNEQUIN,
        function (fbx) {
          self._prepareTemplate(fbx);
          self._loadClips(loader, function () {
            self.ready = true;
            self.loading = false;
            console.log('[CharAnim] Prêt —', Object.keys(self.clips).join(', '));
            if (onDone) onDone();
            try {
              if (typeof toast === 'function') toast('Perso 3D animé chargé');
            } catch (e) {}
          });
        },
        undefined,
        function (err) {
          self.loading = false;
          self.error = err;
          console.warn('[CharAnim] Échec mannequin', err);
        }
      );
    },

    _prepareTemplate(fbx) {
      fbx.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(function (m) {
              if (m) {
                m.side = THREE.FrontSide;
                m.skinning = true;
              }
            });
          }
        }
      });
      // Taille joueur ~1.7 m
      fbx.scale.setScalar(this.scale);
      fbx.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(fbx);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.01) {
        const targetH = 1.75;
        const s = targetH / size.y;
        fbx.scale.multiplyScalar(s);
        fbx.updateMatrixWorld(true);
        box.setFromObject(fbx);
      }
      this.yOffset = -box.min.y;
      fbx.position.y = this.yOffset;
      this.template = fbx;
    },

    _loadClips(loader, done) {
      const keys = Object.keys(ANIM_FILES);
      let left = keys.length;
      const self = this;
      if (!left) {
        done();
        return;
      }
      keys.forEach(function (key) {
        loader.load(
          ANIM_DIR + ANIM_FILES[key],
          function (obj) {
            if (obj.animations && obj.animations.length) {
              const clip = obj.animations[0];
              clip.name = key;
              self.clips[key] = clip;
            }
            if (--left === 0) done();
          },
          undefined,
          function () {
            if (--left === 0) done();
          }
        );
      });
    },

    /** Crée une instance joueur/bot */
    create(tint) {
      if (!this.ready || !this.template) return null;
      const root = this.template.clone(true);
      root.traverse(function (o) {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          if (tint != null && o.material.color) {
            // teinte légère sur matériaux non-peau
            const c = o.material.color;
            if (c.r + c.g + c.b > 0.3) {
              c.lerp(new THREE.Color(tint), 0.35);
            }
          }
        }
        if (o.isSkinnedMesh && o.skeleton) {
          // clone skeleton is handled by clone(true) in recent three; r128 may share
        }
      });
      root.position.set(0, 0, 0);
      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      const self = this;
      Object.keys(this.clips).forEach(function (k) {
        const a = mixer.clipAction(self.clips[k]);
        a.enabled = true;
        a.setEffectiveWeight(1);
        a.clampWhenFinished = true;
        actions[k] = a;
      });
      if (actions.idle) {
        actions.idle.play();
        actions.idle.loop = THREE.LoopRepeat;
      }
      return {
        root: root,
        mixer: mixer,
        actions: actions,
        current: 'idle',
        fade: 0.2
      };
    },

    play(rig, name, opts) {
      if (!rig || !rig.actions) return;
      opts = opts || {};
      if (!rig.actions[name]) name = 'idle';
      if (rig.current === name && !opts.force) return;
      const next = rig.actions[name];
      const prev = rig.actions[rig.current];
      if (prev && prev !== next) prev.fadeOut(opts.fade != null ? opts.fade : 0.2);
      if (next) {
        next.reset();
        next.setEffectiveWeight(1);
        next.fadeIn(opts.fade != null ? opts.fade : 0.2);
        next.play();
        if (opts.once) {
          next.setLoop(THREE.LoopOnce, 0);
          next.clampWhenFinished = true;
        } else {
          next.setLoop(THREE.LoopRepeat, Infinity);
        }
      }
      rig.current = name;
    },

    /**
     * state: { mv, run, sprint, st, air, slide, dead, land }
     * st: 0 stand, 1 crouch, 2 prone
     */
    applyState(rig, state, dt) {
      if (!rig || !rig.mixer) return;
      if (state.dead) {
        this.play(rig, 'death', { once: true, fade: 0.15 });
      } else if (state.slide) {
        this.play(rig, 'dodge', { once: true });
      } else if (state.air) {
        this.play(rig, 'jump');
      } else if (state.st === 1 || state.st === 2) {
        if (state.mv > 0.15) this.play(rig, 'crouchWalk');
        else this.play(rig, 'crouchIdle');
      } else if (state.mv > 0.15) {
        if (state.sprint) this.play(rig, 'sprint');
        else if (state.run) this.play(rig, 'run');
        else this.play(rig, 'walk');
      } else {
        this.play(rig, 'idle');
      }
      // vitesse de lecture selon déplacement
      const act = rig.actions[rig.current];
      if (act && (rig.current === 'walk' || rig.current === 'run' || rig.current === 'sprint' || rig.current === 'crouchWalk')) {
        act.timeScale = 0.7 + Math.min(1.2, state.mv || 0) * 0.8;
      } else if (act) {
        act.timeScale = 1;
      }
      rig.mixer.update(dt);
    }
  };

  window.CharAnim = CharAnim;

  // --- Intégration jeu ---
  function swapPlayerModel() {
    if (!CharAnim.ready || typeof scene === 'undefined') return;
    const tint = typeof CFG !== 'undefined' ? CFG.col : 0x2f6fb5;
    const rig = CharAnim.create(tint);
    if (!rig) return;
    if (typeof pm !== 'undefined' && pm && pm.parent) {
      scene.remove(pm);
    }
    window.pm = rig.root;
    window._playerRig = rig;
    scene.add(rig.root);
    pm.visible = typeof CFG !== 'undefined' ? !!CFG.tp : true;
    // arme sur la main si possible
    try {
      if (typeof setW === 'function') setW();
    } catch (e) {}
  }

  function swapBotModels() {
    if (!CharAnim.ready || typeof bots === 'undefined') return;
    bots.forEach(function (b, i) {
      if (b._rig) return;
      const tint = b.team === 0 ? 0x36e2ff : 0xff3fa4;
      const rig = CharAnim.create(tint);
      if (!rig) return;
      if (b.m && b.m.parent) scene.remove(b.m);
      b.m = rig.root;
      b._rig = rig;
      scene.add(b.m);
      b.m.position.set(b.x, b.y || 0, b.z);
    });
  }

  function swapLobby() {
    if (!CharAnim.ready || typeof lb === 'undefined' || !lb) return;
    try {
      const rig = CharAnim.create(typeof CFG !== 'undefined' ? CFG.col : 0x2f6fb5);
      if (!rig) return;
      if (typeof lch !== 'undefined' && lch && lch.parent) lch.parent.remove(lch);
      window.lch = rig.root;
      window._lobbyRig = rig;
      lb.add(rig.root);
      CharAnim.play(rig, 'idle');
    } catch (e) {}
  }

  // Hook après chargement
  function bootChar() {
    CharAnim.load(function () {
      swapLobby();
      if (typeof run !== 'undefined' && run && typeof phase !== 'undefined' && phase === 'play') {
        swapPlayerModel();
        swapBotModels();
      }
    });
  }

  // Patch animTick pour piloter le mixer
  function patchLoop() {
    if (window.__charPatched) return;
    window.__charPatched = true;
    const prev = window.animTick;
    window.animTick = function (dt) {
      if (typeof prev === 'function') prev(dt);
      if (!CharAnim.ready) return;

      // Lobby idle
      if (window._lobbyRig && (!window.run || window.phase === 'menu')) {
        window._lobbyRig.mixer.update(dt);
      }

      // Joueur
      if (window._playerRig && typeof P !== 'undefined' && P && window.pm) {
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
            run: typeof sprinting !== 'undefined' && sprinting && mv > 0.2,
            sprint: typeof sprinting !== 'undefined' && sprinting && mv > 0.5,
            st: typeof st !== 'undefined' ? st : 0,
            air: air,
            slide: typeof sliding !== 'undefined' && sliding,
            dead: P.hp <= 0
          },
          dt
        );
        pm.position.set(P.x, P.y, P.z);
        pm.rotation.y = P.yaw + Math.PI;
        // désactiver pose procédurale si rig skinned
        if (pm.userData) pm.userData.k1 = null;
      }

      // Bots
      if (typeof bots !== 'undefined') {
        bots.forEach(function (b) {
          if (!b._rig || !b.m) return;
          const sp = b._v != null ? Math.min(1, b._v / 4.5) : 0;
          CharAnim.applyState(
            b._rig,
            {
              mv: sp,
              run: sp > 0.55,
              sprint: sp > 0.9,
              st: 0,
              air: false,
              slide: false,
              dead: b.hp <= 0
            },
            dt
          );
          b.m.position.set(b.x, b.y || 0, b.z);
          if (b.m.rotation) b.m.rotation.y = (b.yaw != null ? b.yaw : 0) + Math.PI;
        });
      }
    };
  }

  // Quand une partie démarre, échanger les modèles
  function patchStart() {
    if (typeof start !== 'function' || window.__charStartPatched) return;
    window.__charStartPatched = true;
    const s0 = start;
    window.start = function () {
      s0.apply(this, arguments);
      setTimeout(function () {
        if (CharAnim.ready) {
          swapPlayerModel();
          swapBotModels();
        }
      }, 200);
    };
  }

  function tryPatch() {
    patchLoop();
    patchStart();
  }

  // Démarrage différé : THREE + FBXLoader doivent exister
  function waitAndBoot() {
    if (typeof THREE === 'undefined' || typeof THREE.FBXLoader === 'undefined') {
      setTimeout(waitAndBoot, 200);
      return;
    }
    tryPatch();
    bootChar();
    // re-patch au cas où start est redéfini plus tard
    setTimeout(tryPatch, 1000);
    setTimeout(tryPatch, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitAndBoot);
  } else {
    waitAndBoot();
  }
})();
