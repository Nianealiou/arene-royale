/**
 * Persos Ducz GLB — correction bugs :
 * - plus de double (cubes + GLB)
 * - plus de "statue" au centre (template jamais dans la scène)
 * - clone squelette correct (SkeletonUtils)
 * - remplacement forcé joueur + bots après start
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

  function safeClone(src) {
    if (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) {
      return THREE.SkeletonUtils.clone(src);
    }
    return src.clone(true);
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
          if (m && m.map) m.map.dispose();
          if (m) m.dispose();
        });
      }
    });
  }

  function removeFromScene(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    else if (typeof scene !== 'undefined' && scene) scene.remove(obj);
  }

  /** Enlève tout modèle marqué charGLB + anciens cubes joueur/bots connus */
  function purgeOrphans() {
    if (typeof scene === 'undefined' || !scene) return;
    const toRemove = [];
    scene.traverse(function (o) {
      if (o.userData && o.userData.charGLB && o !== window.pm) {
        // ne pas retirer le joueur courant
        if (window._playerRig && o === window._playerRig.root) return;
        // bots gérés à part
        let isBot = false;
        if (typeof bots !== 'undefined') {
          for (let i = 0; i < bots.length; i++) {
            if (bots[i].m === o) {
              isBot = true;
              break;
            }
          }
        }
        if (!isBot) toRemove.push(o);
      }
    });
    // Statue au centre : objet charGLB près de (0,0,0) qui n'est ni joueur ni bot
    toRemove.forEach(function (o) {
      removeFromScene(o);
    });
  }

  const CharAnim = {
    ready: false,
    loading: false,
    cache: {},

    loadAll(done) {
      if (this.ready) {
        if (done) done();
        return;
      }
      if (this.loading) return;
      if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
        console.warn('[CharAnim] GLTFLoader manquant');
        return;
      }
      this.loading = true;
      const urls = Array.from(
        new Set([MODELS.player, MODELS.lobby, MODELS.botAlly].concat(MODELS.botEnemy))
      );
      const loader = new THREE.GLTFLoader();
      const self = this;
      let left = urls.length;

      urls.forEach(function (url) {
        loader.load(
          url,
          function (gltf) {
            // IMPORTANT : ne jamais scene.add(gltf.scene)
            const root = gltf.scene;
            root.userData.charGLB = true;
            root.userData.isTemplate = true;

            const clips = {};
            (gltf.animations || []).forEach(function (c) {
              clips[c.name] = c;
            });

            root.traverse(function (o) {
              if (o.isMesh) {
                o.castShadow = true;
                o.receiveShadow = true;
                o.frustumCulled = true;
              }
            });

            // Normaliser taille ~1.75 m, pieds au sol local y=0
            root.scale.set(1, 1, 1);
            root.position.set(0, 0, 0);
            root.rotation.set(0, 0, 0);
            root.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            box.getSize(size);
            if (size.y > 0.01) {
              const s = 1.75 / size.y;
              root.scale.setScalar(s);
              root.updateMatrixWorld(true);
              box = new THREE.Box3().setFromObject(root);
            }
            root.position.y = -box.min.y;
            root.updateMatrixWorld(true);

            // Parent invisible hors scène (stockage uniquement)
            const holder = new THREE.Group();
            holder.name = 'charTemplate_' + url;
            holder.visible = false;
            holder.add(root);
            // holder n'est ajouté nulle part → pas de statue

            self.cache[url] = { template: root, clips: clips };
            console.log('[CharAnim] chargé', url, Object.keys(clips).length, 'anims');

            if (--left <= 0) {
              self.ready = true;
              self.loading = false;
              try {
                if (typeof toast === 'function') toast('Persos 3D prêts');
              } catch (e) {}
              if (done) done();
            }
          },
          undefined,
          function (err) {
            console.warn('[CharAnim] erreur', url, err);
            if (--left <= 0) {
              self.loading = false;
              if (Object.keys(self.cache).length) {
                self.ready = true;
                if (done) done();
              }
            }
          }
        );
      });
    },

    create(url) {
      const pack = this.cache[url];
      if (!pack) return null;

      const root = safeClone(pack.template);
      root.userData.charGLB = true;
      root.userData.isTemplate = false;
      root.visible = true;
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);

      // Désactiver pose procédurale
      root.userData.k1 = null;

      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      Object.keys(pack.clips).forEach(function (name) {
        try {
          const a = mixer.clipAction(pack.clips[name]);
          a.enabled = true;
          actions[name] = a;
        } catch (e) {
          console.warn('clip', name, e);
        }
      });

      const startName = actions.Idle ? 'Idle' : actions.Idle_Neutral ? 'Idle_Neutral' : null;
      if (startName) {
        actions[startName].reset().setLoop(THREE.LoopRepeat, Infinity).play();
      }

      return {
        root: root,
        mixer: mixer,
        actions: actions,
        current: startName || '',
        url: url
      };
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

    applyState(rig, state, dt) {
      if (!rig || !rig.mixer) return;
      if (state.dead) this.play(rig, 'Death', { once: true, fade: 0.1 });
      else if (state.slide) this.play(rig, 'Roll', { once: true });
      else if (state.shoot && state.mv > 0.25) this.play(rig, 'Run_Shoot');
      else if (state.shoot) this.play(rig, state.aim ? 'Idle_Gun_Pointing' : 'Gun_Shoot', { once: !state.aim });
      else if (state.air) this.play(rig, state.mv > 0.15 ? 'Run' : 'Idle');
      else if (state.mv > 0.55) this.play(rig, 'Run');
      else if (state.mv > 0.12) this.play(rig, 'Walk');
      else this.play(rig, 'Idle');

      const act = rig.actions[rig.current];
      if (act && (rig.current === 'Walk' || rig.current === 'Run' || rig.current === 'Run_Shoot')) {
        act.timeScale = 0.8 + Math.min(1, state.mv || 0) * 0.5;
      } else if (act) act.timeScale = 1;
      rig.mixer.update(dt);
    }
  };
  window.CharAnim = CharAnim;

  function killProcedural(obj) {
    if (!obj) return;
    removeFromScene(obj);
    // ne dispose pas forcément (peut être partagé) — juste retirer
  }

  function swapPlayer() {
    if (!CharAnim.ready || typeof scene === 'undefined') return false;
    const rig = CharAnim.create(MODELS.player);
    if (!rig) return false;

    // Retirer l'ancien joueur (cube ou GLB)
    if (window.pm) killProcedural(window.pm);
    if (window._playerRig && window._playerRig.root && window._playerRig.root !== rig.root) {
      killProcedural(window._playerRig.root);
    }

    window.pm = rig.root;
    window._playerRig = rig;
    scene.add(rig.root);
    rig.root.visible = typeof CFG !== 'undefined' ? !!CFG.tp : true;
    // Couper pose procédurale
    if (window.pm.userData) {
      window.pm.userData.k1 = null;
      window.pm.userData.charGLB = true;
    }
    try {
      if (typeof setW === 'function') setW();
    } catch (e) {}
    return true;
  }

  function swapBots() {
    if (!CharAnim.ready || typeof bots === 'undefined') return;
    bots.forEach(function (b, i) {
      if (b._rig && b._rig.root === b.m) return; // déjà GLB
      const ally = typeof MODE !== 'undefined' && MODE && b.team === 0;
      const url = ally ? MODELS.botAlly : MODELS.botEnemy[i % MODELS.botEnemy.length];
      const rig = CharAnim.create(url);
      if (!rig) return;
      if (b.m) killProcedural(b.m);
      b.m = rig.root;
      b._rig = rig;
      b.m.userData.k1 = null;
      b.m.userData.charGLB = true;
      scene.add(b.m);
      b.m.position.set(b.x, b.y || 0, b.z);
    });
  }

  function swapLobby() {
    if (!CharAnim.ready || typeof lb === 'undefined' || !lb) return;
    try {
      const rig = CharAnim.create(MODELS.lobby);
      if (!rig) return;
      if (typeof lch !== 'undefined' && lch) {
        if (lch.parent) lch.parent.remove(lch);
      }
      window.lch = rig.root;
      window._lobbyRig = rig;
      lb.add(rig.root);
      CharAnim.play(rig, 'Idle');
    } catch (e) {
      console.warn('[CharAnim] lobby', e);
    }
  }

  function applyAll() {
    if (!CharAnim.ready) return;
    purgeOrphans();
    swapLobby();
    if (typeof run !== 'undefined' && run && typeof scene !== 'undefined') {
      swapPlayer();
      swapBots();
      purgeOrphans();
    }
  }

  function patchAnimTick() {
    if (window.__charFixTick) return;
    window.__charFixTick = true;
    const prev = window.animTick;
    window.animTick = function (dt) {
      if (typeof prev === 'function') {
        try {
          prev(dt);
        } catch (e) {}
      }
      if (!CharAnim.ready) return;

      // Lobby seulement hors partie
      if (window._lobbyRig && (!window.run || window.phase === 'menu')) {
        window._lobbyRig.mixer.update(dt);
      }

      if (window._playerRig && typeof P !== 'undefined' && P && window.pm === window._playerRig.root) {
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
            st: typeof st !== 'undefined' ? st : 0,
            air: air,
            slide: typeof sliding !== 'undefined' && sliding,
            dead: P.hp <= 0,
            shoot: typeof fh !== 'undefined' && !!fh,
            aim: typeof aiming !== 'undefined' && aiming
          },
          dt
        );
        pm.position.set(P.x, P.y, P.z);
        pm.rotation.set(0, P.yaw + Math.PI, 0);
        // Empêcher pose() procédurale
        if (pm.userData) pm.userData.k1 = null;
      }

      if (typeof bots !== 'undefined') {
        bots.forEach(function (b) {
          if (!b._rig || b.m !== b._rig.root) return;
          const sp = b._v != null ? Math.min(1, b._v / 4.5) : 0;
          CharAnim.applyState(
            b._rig,
            {
              mv: sp,
              air: false,
              slide: false,
              dead: b.hp <= 0,
              shoot: !!b.mz
            },
            dt
          );
          b.m.position.set(b.x, b.y || 0, b.z);
          if (b.yaw != null) b.m.rotation.y = b.yaw + Math.PI;
          else if (b.tg && typeof P !== 'undefined' && P) {
            b.m.rotation.y = Math.atan2(P.x - b.x, P.z - b.z) + Math.PI;
          }
          if (b.m.userData) b.m.userData.k1 = null;
        });
      }

      // Nettoyage occasionnel statue centre
      if (Math.random() < 0.02) purgeOrphans();
    };
  }

  function patchStart() {
    if (window.__charFixStart) return;
    window.__charFixStart = true;
    if (typeof start !== 'function') return;
    const s0 = start;
    window.start = function () {
      s0.apply(this, arguments);
      // Plusieurs essais : bots créés après un tick
      [200, 600, 1200, 2500].forEach(function (ms) {
        setTimeout(function () {
          if (!CharAnim.ready) return;
          swapPlayer();
          swapBots();
          purgeOrphans();
        }, ms);
      });
    };
  }

  function boot() {
    if (typeof THREE === 'undefined') {
      setTimeout(boot, 200);
      return;
    }
    if (typeof THREE.GLTFLoader === 'undefined') {
      setTimeout(boot, 200);
      return;
    }
    patchAnimTick();
    patchStart();
    CharAnim.loadAll(function () {
      applyAll();
      patchStart(); // au cas où start a été re-wrap après
    });
    setTimeout(patchStart, 2000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
