// The /cube page: a slowly spinning colored cube drawn with plain WebGL.

// Runs in the browser. Kept as a real function so tests can run it against a fake document.
function cubeScript(document, requestAnimationFrame) {
  const canvas = document.getElementById('cube');
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) {
    canvas.hidden = true;
    document.getElementById('fallback').hidden = false;
    return;
  }

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec3 position;
    attribute vec3 color;
    uniform mat4 matrix;
    varying vec3 vColor;
    void main() { gl_Position = matrix * vec4(position, 1.0); vColor = color; }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 vColor;
    void main() { gl_FragColor = vec4(vColor, 1.0); }`));
  gl.linkProgram(program);
  gl.useProgram(program);

  // Each face: 4 corners and one color.
  const faces = [
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0.95, 0.3, 0.3]],
    [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [0.3, 0.8, 0.4]],
    [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [0.3, 0.5, 0.95]],
    [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0.95, 0.85, 0.3]],
    [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], [0.8, 0.4, 0.9]],
    [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [0.3, 0.85, 0.9]],
  ];
  const vertices = [];
  const indices = [];
  faces.forEach((face, i) => {
    for (let c = 0; c < 4; c++) vertices.push(...face[c], ...face[4]);
    const o = i * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const attribute = (name, offset) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
  };
  attribute('position', 0);
  attribute('color', 12);
  const matrixLocation = gl.getUniformLocation(program, 'matrix');

  // 4x4 column-major matrices.
  const multiply = (a, b) => {
    const out = new Array(16).fill(0);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        for (let k = 0; k < 4; k++) out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
      }
    }
    return out;
  };
  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  };
  const rotateX = (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
  const rotateY = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
  const translateZ = (z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1];

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.97, 0.97, 0.97, 1);
  const projection = perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);

  function draw(time) {
    const angle = time / 2000; // slow: about one turn every 12 seconds
    const model = multiply(translateZ(-6), multiply(rotateX(angle * 0.7), rotateY(angle)));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(matrixLocation, false, new Float32Array(multiply(projection, model)));
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

function renderCubePage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cube · Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    canvas { display: block; max-width: 100%; }
  </style>
</head>
<body>
  <p><a href="/">← Back to tasks</a></p>
  <h1>Cube</h1>
  <canvas id="cube" width="400" height="400"></canvas>
  <p id="fallback" hidden>3D is not available</p>
  <script>(${cubeScript})(document, requestAnimationFrame);</script>
</body>
</html>`;
}

module.exports = { renderCubePage, cubeScript };
