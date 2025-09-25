import { useEffect, useRef, useState } from "react";
import * as THREE from 'three';
import { useIsMobile } from "@/hooks/use-mobile";

interface AIHologramFaceProps {
  isStreaming?: boolean;
  isListening?: boolean;
  chatType?: "general" | "private" | "design" | "wholesale";
}

export default function AIHologramFace({ 
  isStreaming = false, 
  isListening = false,
  chatType = "wholesale" 
}: AIHologramFaceProps) {
  const isMobile = useIsMobile();
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene>();
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const cameraRef = useRef<THREE.PerspectiveCamera>();
  const headGroupRef = useRef<THREE.Group>();
  const animationFrameRef = useRef<number>();
  const materialRef = useRef<THREE.ShaderMaterial>();
  const wireframeMaterialRef = useRef<THREE.LineBasicMaterial>();
  const hologramMaterialsRef = useRef<THREE.ShaderMaterial[]>([]);
  const wireframeMaterialsRef = useRef<THREE.LineBasicMaterial[]>([]);
  
  // Facial feature references for animation
  const leftEyeRef = useRef<THREE.Mesh>();
  const rightEyeRef = useRef<THREE.Mesh>();
  const mouthGroupRef = useRef<THREE.Group>();
  const leftBrowRef = useRef<THREE.Line>();
  const rightBrowRef = useRef<THREE.Line>();
  
  // State refs to avoid stale closure in animate loop
  const isStreamingRef = useRef(isStreaming);
  const isListeningRef = useRef(isListening);
  
  // Blink timing state
  const nextBlinkTimeRef = useRef(2 + Math.random() * 3); // Random 2-5 seconds
  
  const clockRef = useRef(new THREE.Clock());
  const [isInitialized, setIsInitialized] = useState(false);
  const resourcesRef = useRef<(THREE.BufferGeometry | THREE.Material | THREE.Texture)[]>([]);

  // Create anatomically improved holographic head geometry
  const createSimpleHolographicHead = () => {
    // Sphere with enhanced human head proportions for hologram
    const headGeometry = new THREE.SphereGeometry(1.0, 48, 32); // Increased detail for facial features
    
    const positions = headGeometry.attributes.position;
    const vertices = positions.array as Float32Array;
    
    // Enhanced modifications for realistic facial structure
    for (let i = 0; i < vertices.length; i += 3) {
      let x = vertices[i];
      let y = vertices[i + 1];
      let z = vertices[i + 2];
      
      const length = Math.sqrt(x * x + y * y + z * z);
      const nx = x / length;
      const ny = y / length;
      const nz = z / length;
      
      // Face area modifications (front of head)
      if (nz > 0 && ny > -0.5) {
        // General face flattening
        z *= 0.85;
        
        // Create eye socket areas (depressions)
        if (ny > 0.1 && ny < 0.4 && Math.abs(nx) > 0.2 && Math.abs(nx) < 0.5) {
          z *= 0.88; // Deeper eye sockets
          y *= 1.02; // Slightly raise eye area
        }
        
        // Nose bridge area (center vertical line)
        if (Math.abs(nx) < 0.15 && ny > -0.1 && ny < 0.3) {
          z *= 0.95; // Nose bridge protrusion
        }
        
        // Cheekbone definition
        if (ny > -0.1 && ny < 0.2 && Math.abs(nx) > 0.3 && Math.abs(nx) < 0.7) {
          const cheekFactor = 1 + (Math.abs(nx) - 0.3) * 0.3;
          x *= cheekFactor;
          z *= 0.92; // Slight cheek protrusion
        }
        
        // Jaw line definition
        if (ny > -0.5 && ny < -0.1 && Math.abs(nx) > 0.2 && Math.abs(nx) < 0.8) {
          const jawStrength = Math.max(0, (0.8 - Math.abs(nx)) / 0.6);
          z *= (0.88 + jawStrength * 0.05);
          
          // More defined jaw at the corners
          if (Math.abs(nx) > 0.4) {
            x *= 1.05;
          }
        }
        
        // Forehead area (smoother curve)
        if (ny > 0.4) {
          z *= 0.92;
          y *= 1.01;
        }
      }
      
      // Side of head modifications
      if (Math.abs(nz) < 0.3) {
        // Temporal area (sides of head)
        if (ny > 0 && ny < 0.5) {
          const tempFactor = 1 - Math.abs(nz) * 0.1;
          x *= tempFactor;
        }
      }
      
      // Enhanced neck area with better proportions
      if (ny < -0.6) {
        const neckDepth = (-ny - 0.6) / 0.4; // 0 to 1 from jaw to neck bottom
        const neckFactor = Math.max(0.3, 1 - neckDepth * 0.5);
        x *= neckFactor;
        z *= neckFactor;
        
        // Smoother neck curve
        y *= (1 - neckDepth * 0.05);
      }
      
      // Back of head (occipital area)
      if (nz < -0.2) {
        // Slightly flatten back of head
        z *= 0.95;
        
        // Natural head curve
        if (ny > 0.2) {
          z *= 0.98;
        }
      }
      
      vertices[i] = x;
      vertices[i + 1] = y;
      vertices[i + 2] = z;
    }
    
    positions.needsUpdate = true;
    headGeometry.computeVertexNormals();
    
    return headGeometry;
  };

  // Update state refs when props change to fix stale closure in animate loop
  useEffect(() => {
    isStreamingRef.current = isStreaming;
    isListeningRef.current = isListening;
  }, [isStreaming, isListening]);

  // Create facial features geometry with proper material tracking
  const createFacialFeatures = () => {
    const features = new THREE.Group();

    // Eyes - two small spheres positioned in eye sockets
    const createEyes = () => {
      const eyeGroup = new THREE.Group();
      
      // Left eye
      const leftEyeGeometry = new THREE.SphereGeometry(0.08, 16, 12);
      const leftEyeMaterial = createHolographicScanlineMaterial();
      const leftEye = new THREE.Mesh(leftEyeGeometry, leftEyeMaterial);
      leftEye.position.set(-0.25, 0.2, 0.75); // Left eye socket position
      leftEyeRef.current = leftEye; // Store reference for animation
      eyeGroup.add(leftEye);
      resourcesRef.current.push(leftEyeGeometry);
      hologramMaterialsRef.current.push(leftEyeMaterial);
      
      // Right eye
      const rightEyeGeometry = new THREE.SphereGeometry(0.08, 16, 12);
      const rightEyeMaterial = createHolographicScanlineMaterial();
      const rightEye = new THREE.Mesh(rightEyeGeometry, rightEyeMaterial);
      rightEye.position.set(0.25, 0.2, 0.75); // Right eye socket position
      rightEyeRef.current = rightEye; // Store reference for animation
      eyeGroup.add(rightEye);
      resourcesRef.current.push(rightEyeGeometry);
      hologramMaterialsRef.current.push(rightEyeMaterial);
      
      return eyeGroup;
    };

    // Nose - elongated geometry in center of face
    const createNose = () => {
      const noseGroup = new THREE.Group();
      
      // Nose bridge and tip
      const noseGeometry = new THREE.CylinderGeometry(0.04, 0.06, 0.25, 8);
      const noseMaterial = createHolographicScanlineMaterial();
      const nose = new THREE.Mesh(noseGeometry, noseMaterial);
      nose.position.set(0, 0.05, 0.8);
      nose.rotation.x = Math.PI * 0.1; // Slight forward tilt
      noseGroup.add(nose);
      resourcesRef.current.push(noseGeometry);
      hologramMaterialsRef.current.push(noseMaterial);
      
      // Nostrils - small spheres
      const nostrilGeometry = new THREE.SphereGeometry(0.025, 8, 6);
      
      const leftNostrilMaterial = createHolographicScanlineMaterial();
      const leftNostril = new THREE.Mesh(nostrilGeometry, leftNostrilMaterial);
      leftNostril.position.set(-0.05, -0.08, 0.85);
      noseGroup.add(leftNostril);
      hologramMaterialsRef.current.push(leftNostrilMaterial);
      
      const rightNostrilMaterial = createHolographicScanlineMaterial();
      const rightNostril = new THREE.Mesh(nostrilGeometry, rightNostrilMaterial);
      rightNostril.position.set(0.05, -0.08, 0.85);
      noseGroup.add(rightNostril);
      hologramMaterialsRef.current.push(rightNostrilMaterial);
      
      resourcesRef.current.push(nostrilGeometry);
      
      return noseGroup;
    };

    // Mouth - horizontal line with slight curve
    const createMouth = () => {
      const mouthGroup = new THREE.Group();
      
      // Mouth line using BufferGeometry (centered at y=0 for proper scaling)
      const mouthPoints = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = (t - 0.5) * 0.3; // Width of mouth
        const y = 0; // Centered for proper scaling
        const z = 0.75 + Math.sin(t * Math.PI) * 0.05; // Slight curve
        mouthPoints.push(new THREE.Vector3(x, y, z));
      }
      
      const mouthGeometry = new THREE.BufferGeometry().setFromPoints(mouthPoints);
      const mouthMaterial = createEnhancedWireframeMaterial();
      const mouthLine = new THREE.Line(mouthGeometry, mouthMaterial);
      mouthGroup.add(mouthLine);
      mouthGroupRef.current = mouthGroup; // Store reference for animation
      mouthGroup.position.y = -0.3; // Set baseline position below nose
      resourcesRef.current.push(mouthGeometry);
      wireframeMaterialsRef.current.push(mouthMaterial);
      
      return mouthGroup;
    };

    // Eyebrows - lines above eyes
    const createEyebrows = () => {
      const browGroup = new THREE.Group();
      
      // Left eyebrow
      const leftBrowPoints = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = -0.35 + t * 0.25; // Above left eye
        const y = 0.35 + Math.sin(t * Math.PI) * 0.03; // Slight arch
        const z = 0.72;
        leftBrowPoints.push(new THREE.Vector3(x, y, z));
      }
      
      const leftBrowGeometry = new THREE.BufferGeometry().setFromPoints(leftBrowPoints);
      const leftBrowMaterial = createEnhancedWireframeMaterial();
      const leftBrow = new THREE.Line(leftBrowGeometry, leftBrowMaterial);
      leftBrowRef.current = leftBrow; // Store reference for animation
      browGroup.add(leftBrow);
      resourcesRef.current.push(leftBrowGeometry);
      wireframeMaterialsRef.current.push(leftBrowMaterial);
      
      // Right eyebrow
      const rightBrowPoints = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = 0.1 + t * 0.25; // Above right eye
        const y = 0.35 + Math.sin(t * Math.PI) * 0.03; // Slight arch
        const z = 0.72;
        rightBrowPoints.push(new THREE.Vector3(x, y, z));
      }
      
      const rightBrowGeometry = new THREE.BufferGeometry().setFromPoints(rightBrowPoints);
      const rightBrowMaterial = createEnhancedWireframeMaterial();
      const rightBrow = new THREE.Line(rightBrowGeometry, rightBrowMaterial);
      rightBrowRef.current = rightBrow; // Store reference for animation
      browGroup.add(rightBrow);
      resourcesRef.current.push(rightBrowGeometry);
      wireframeMaterialsRef.current.push(rightBrowMaterial);
      
      return browGroup;
    };

    // Add all facial features to the group
    features.add(createEyes());
    features.add(createNose());
    features.add(createMouth());
    features.add(createEyebrows());

    return features;
  };

  // Optimized holographic material with clear horizontal scanning lines
  const createHolographicScanlineMaterial = () => {
    const vertexShader = `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec2 vUv;
      
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    
    const fragmentShader = `
      uniform float time;
      uniform vec3 color;
      uniform float opacity;
      uniform float scanlineIntensity;
      uniform float scanlineFrequency;
      
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec2 vUv;
      
      void main() {
        // Clean horizontal scanning lines like in reference image
        float scanY = vWorldPosition.y + time * 0.5;
        float scanline = step(0.5, sin(scanY * scanlineFrequency));
        
        // Create bright scanning bands that move down
        float movingScan = step(0.8, sin((vWorldPosition.y - time * 2.0) * 8.0));
        
        // Fresnel effect for holographic glow
        vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
        float fresnel = pow(1.0 - dot(vNormal, viewDirection), 3.0);
        
        // Base color with fresnel glow
        vec3 baseColor = color * (0.4 + fresnel * 0.6);
        
        // Apply scanning effects
        vec3 finalColor = baseColor * (1.0 + scanline * scanlineIntensity);
        finalColor += color * movingScan * 1.5; // Bright moving scan lines
        
        // Clean output without excessive flicker
        float alpha = opacity * (0.8 + scanline * 0.2 + movingScan * 0.3);
        
        gl_FragColor = vec4(finalColor, alpha);
      }
    `;
    
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        time: { value: 0.0 },
        color: { value: new THREE.Color(0x00ccff) }, // Bright cyan like reference
        opacity: { value: 0.3 },
        scanlineIntensity: { value: 1.0 },
        scanlineFrequency: { value: 20.0 } // More frequent lines like reference
      },
      transparent: true,
      blending: THREE.AdditiveBlending, // Better glow effect
      side: THREE.DoubleSide
    });
    
    resourcesRef.current.push(material);
    return material;
  };

  // Enhanced wireframe material for holographic effect
  const createEnhancedWireframeMaterial = () => {
    const material = new THREE.LineBasicMaterial({
      color: 0x00ccff, // Bright cyan like the reference image
      transparent: true,
      opacity: 0.9, // More visible
      linewidth: 2.0 // Thicker lines
    });
    
    resourcesRef.current.push(material);
    return material;
  };

  // Initialize the scene
  useEffect(() => {
    if (!mountRef.current || isInitialized) return;

    try {
      // Scene setup
      const scene = new THREE.Scene();
      sceneRef.current = scene;

      // Camera with better positioning
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
      camera.position.set(0, 0.1, 2.5);
      camera.lookAt(0, 0, 0);
      cameraRef.current = camera;

      // Renderer with enhanced settings
      const renderer = new THREE.WebGLRenderer({ 
        antialias: true, 
        alpha: true,
        powerPreference: "high-performance"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      rendererRef.current = renderer;

      // Create simple holographic head geometry
      const headGeometry = createSimpleHolographicHead();
      resourcesRef.current.push(headGeometry);
      const holographicMaterial = createHolographicScanlineMaterial();
      const wireframeMaterial = createEnhancedWireframeMaterial();
      
      materialRef.current = holographicMaterial;
      wireframeMaterialRef.current = wireframeMaterial;

      // Basic material doesn't need camera position

      // Create head group
      const headGroup = new THREE.Group();
      
      // Solid holographic mesh with reduced opacity to emphasize wireframe
      const solidHead = new THREE.Mesh(headGeometry, holographicMaterial);
      headGroup.add(solidHead);
      
      // Wireframe overlay using EdgesGeometry for holographic effect
      const wireframeGeometry = new THREE.EdgesGeometry(headGeometry, 15); // Only show significant edges
      const wireframeHead = new THREE.LineSegments(wireframeGeometry, wireframeMaterial);
      headGroup.add(wireframeHead);
      
      resourcesRef.current.push(wireframeGeometry);
      
      // Add facial features to the head
      const facialFeatures = createFacialFeatures();
      headGroup.add(facialFeatures);
      
      // Position and scale
      headGroup.scale.set(0.6, 0.6, 0.6);
      headGroup.position.set(0, -0.05, 0);
      
      headGroupRef.current = headGroup;
      scene.add(headGroup);

      // Simplified holographic lighting - minimal setup for better wireframe visibility
      const ambientLight = new THREE.AmbientLight(0x001133, 0.2);
      scene.add(ambientLight);
      
      // Single main light for wireframe illumination
      const mainLight = new THREE.DirectionalLight(0x00ccff, 0.4);
      mainLight.position.set(0, 1, 2);
      mainLight.target.position.set(0, 0, 0);
      mainLight.castShadow = false;
      scene.add(mainLight);
      scene.add(mainLight.target);

      mountRef.current.appendChild(renderer.domElement);
      setIsInitialized(true);

      // Enhanced animation loop
      const animate = () => {
        if (!renderer || !scene || !camera) return;

        animationFrameRef.current = requestAnimationFrame(animate);

        const time = clockRef.current.getElapsedTime();
        
        // Update shader uniforms for holographic effects - all materials
        const allHologramMaterials = [holographicMaterial, ...hologramMaterialsRef.current];
        allHologramMaterials.forEach(material => {
          if (material) {
            material.uniforms.time.value = time;
            
            // Update based on state - reduced opacity to emphasize wireframe
            if (isStreamingRef.current) {
              material.uniforms.opacity.value = 0.3;
              material.uniforms.scanlineIntensity.value = 1.2;
            } else if (isListeningRef.current) {
              material.uniforms.opacity.value = 0.2;
              material.uniforms.scanlineIntensity.value = 1.0;
            } else {
              material.uniforms.opacity.value = 0.15;
              material.uniforms.scanlineIntensity.value = 0.8;
            }
          }
        });

        // Update wireframe materials (mouth, eyebrows, head wireframe) with animated opacity
        const allWireframeMaterials = [wireframeMaterialRef.current, ...wireframeMaterialsRef.current];
        allWireframeMaterials.forEach(material => {
          if (material) {
            let baseOpacity = 0.4;
            let pulseIntensity = 0.1;
            
            // State-based opacity changes
            if (isStreamingRef.current) {
              baseOpacity = 0.8;
              pulseIntensity = 0.2;
            } else if (isListeningRef.current) {
              baseOpacity = 0.6;
              pulseIntensity = 0.15;
            }
            
            // Gentle pulse animation
            const pulse = Math.sin(time * 2.0) * pulseIntensity;
            material.opacity = Math.max(0.1, baseOpacity + pulse);
            material.needsUpdate = true;
          }
        });
        
        // Sophisticated life-like animations with enhanced personality
        if (headGroup) {
          // State-based animation multipliers for more expressive movement
          let headTiltMultiplier = 1.0;
          let headBobMultiplier = 1.0;
          
          if (isStreamingRef.current) {
            // More animated when talking
            headTiltMultiplier = 1.5;
            headBobMultiplier = 1.3;
          } else if (isListeningRef.current) {
            // Attentive nodding
            headTiltMultiplier = 0.8;
            headBobMultiplier = 1.1;
          }
          
          // Natural idle head movement - enhanced based on state
          const idleMovement = {
            rotationY: (Math.sin(time * 0.2) * 0.05 + Math.sin(time * 0.7) * 0.02) * headTiltMultiplier,
            rotationX: (Math.sin(time * 0.15) * 0.025 + Math.cos(time * 0.6) * 0.015) * headBobMultiplier,
            rotationZ: Math.sin(time * 0.3) * 0.008
          };
          
          // Enhanced breathing cycle - more realistic
          const breathCycle = time * 0.8;
          const inhale = (Math.sin(breathCycle) + 1) / 2; // 0 to 1
          const breathScale = 1 + (inhale * 0.015 + Math.sin(breathCycle * 2) * 0.003);
          
          // Micro movements for realism
          const microMovements = {
            posY: Math.sin(time * 1.2) * 0.008 + Math.sin(time * 0.9) * 0.005,
            posX: Math.sin(time * 0.4) * 0.003,
            posZ: Math.sin(time * 0.35) * 0.002
          };
          
          // Apply all movements
          headGroup.rotation.y = idleMovement.rotationY;
          headGroup.rotation.x = idleMovement.rotationX;
          headGroup.rotation.z = idleMovement.rotationZ;
          
          headGroup.position.set(
            microMovements.posX,
            -0.05 + microMovements.posY,
            microMovements.posZ
          );
          
          headGroup.scale.set(
            0.6 * breathScale,
            0.6 * breathScale,
            0.6 * breathScale
          );
        }

        // Facial feature animations
        if (leftEyeRef.current && rightEyeRef.current) {
          // Natural blinking animation with random intervals
          let eyeScaleY = 1.0;
          
          if (time >= nextBlinkTimeRef.current) {
            // Time for a blink
            const blinkDuration = 0.15; // 150ms blink
            const blinkElapsed = time - nextBlinkTimeRef.current;
            
            if (blinkElapsed < blinkDuration) {
              // Blinking - quick close and open
              const blinkProgress = blinkElapsed / blinkDuration;
              if (blinkProgress < 0.5) {
                // Closing
                eyeScaleY = 1.0 - (blinkProgress * 2) * 0.9; // Close to 0.1
              } else {
                // Opening
                eyeScaleY = 0.1 + ((blinkProgress - 0.5) * 2) * 0.9; // Open back to 1.0
              }
            } else {
              // Blink finished, set next blink time
              nextBlinkTimeRef.current = time + 2 + Math.random() * 4; // Random 2-6 seconds
            }
          }
          
          // Apply blinking to both eyes
          leftEyeRef.current.scale.y = eyeScaleY;
          rightEyeRef.current.scale.y = eyeScaleY;
        }

        // Enhanced mouth animation during streaming (talking)
        if (mouthGroupRef.current) {
          let mouthOffsetY = 0;
          let mouthScaleX = 1.0;
          let mouthScaleY = 1.0;
          
          if (isStreamingRef.current) {
            // More realistic talking animation - mouth opening/closing
            const talkCycle1 = time * 6.0; // Primary talking frequency
            const talkCycle2 = time * 4.3; // Secondary frequency for variation
            const talkCycle3 = time * 8.7; // Tertiary for micro-movements
            
            // Vertical mouth opening (simulating speech)
            mouthScaleY = 1.0 + Math.sin(talkCycle1) * 0.3 + Math.sin(talkCycle2) * 0.15;
            // Horizontal mouth movement (articulation)
            mouthScaleX = 1.0 + Math.sin(talkCycle2 * 1.3) * 0.08;
            // Slight vertical position change
            mouthOffsetY = Math.sin(talkCycle1 * 0.7) * 0.015 + Math.sin(talkCycle3) * 0.008;
          } else if (isListeningRef.current) {
            // Subtle mouth movement during listening
            mouthOffsetY = Math.sin(time * 1.5) * 0.005;
            mouthScaleY = 1.0 + Math.sin(time * 2.0) * 0.02;
          }
          
          mouthGroupRef.current.position.y = -0.3 + mouthOffsetY;
          mouthGroupRef.current.scale.set(mouthScaleX, mouthScaleY, 1.0);
        }

        // Eyebrow animation - subtle expressions
        if (leftBrowRef.current && rightBrowRef.current) {
          let browLift = 0;
          
          if (isStreamingRef.current) {
            // Slight brow movement during talking
            browLift = Math.sin(time * 3.0) * 0.01 + 0.005;
          } else if (isListeningRef.current) {
            // Attentive brow position
            browLift = Math.sin(time * 0.8) * 0.008 + 0.008;
          } else {
            // Neutral subtle movement
            browLift = Math.sin(time * 0.4) * 0.003;
          }
          
          leftBrowRef.current.position.y = browLift;
          rightBrowRef.current.position.y = browLift;
        }

        
        // Simplified lighting animation - no flicker for clean hologram effect
        // Holographic lighting should be stable for better wireframe visibility

        renderer.render(scene, camera);
      };

      animate();

    } catch (error) {
      console.error('Error initializing hologram:', error);
    }

    // Cleanup
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      resourcesRef.current.forEach(resource => {
        if ('dispose' in resource) {
          resource.dispose();
        }
      });
      
      if (rendererRef.current && mountRef.current?.contains(rendererRef.current.domElement)) {
        mountRef.current.removeChild(rendererRef.current.domElement);
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      if (!rendererRef.current || !cameraRef.current || !mountRef.current) return;
      
      const width = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;
      
      cameraRef.current.aspect = width / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(width, height);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    if (mountRef.current) {
      resizeObserver.observe(mountRef.current);
      handleResize();
    }

    return () => resizeObserver.disconnect();
  }, [isInitialized]);

  // Update material based on props and chat type
  useEffect(() => {
    if (materialRef.current && wireframeMaterialRef.current) {
      // Set colors based on chat type
      let color = new THREE.Color(0x00ffff);
      switch (chatType) {
        case "wholesale":
          color = new THREE.Color(0x00ffff); // Cyan for wholesale
          break;
        case "design":
          color = new THREE.Color(0xff00ff); // Magenta for design
          break;
        case "private":
          color = new THREE.Color(0x00ff00); // Green for private
          break;
        default:
          color = new THREE.Color(0x0099ff); // Blue for general
      }
      
      // Update main head material
      materialRef.current.uniforms.color.value = color;
      
      // Update all hologram materials (eyes, nose, nostrils)
      hologramMaterialsRef.current.forEach(material => {
        if (material && material.uniforms && material.uniforms.color) {
          material.uniforms.color.value = color;
        }
      });
      
      // Update all wireframe materials (head wireframe, mouth, eyebrows)
      const allWireframeMaterials = [wireframeMaterialRef.current, ...wireframeMaterialsRef.current];
      allWireframeMaterials.forEach(material => {
        if (material) {
          material.color.set(color);
          material.needsUpdate = true;
        }
      });
    }
  }, [isStreaming, isListening, chatType]);

  return (
    <div className="w-full h-full relative">
      <div 
        ref={mountRef} 
        className="w-full h-full overflow-hidden"
        style={{ 
          minHeight: isMobile ? '200px' : '300px',
          maxHeight: isMobile ? '250px' : '500px',
          background: 'radial-gradient(circle at center, rgba(0,50,100,0.2) 0%, rgba(0,0,0,0.95) 100%)'
        }}
      />
      
      {/* Enhanced status indicator */}
      <div className={`absolute bottom-2 left-2 ${isMobile ? 'text-xs' : 'text-xs'} text-red-400 opacity-70 font-mono`}>
        {isStreaming ? "● ПЕРЕДАЧА ДАННЫХ" : isListening ? "● АНАЛИЗ СИГНАЛА" : "● ТЕСТ ОБНОВЛЕНИЯ"}
      </div>
      
      {/* Hologram quality indicator */}
      <div className={`absolute top-2 right-2 ${isMobile ? 'text-xs' : 'text-xs'} text-red-400 opacity-50 font-mono`}>
        🚨 ФАЙЛ ОБНОВЛЕН 🚨
      </div>
    </div>
  );
}