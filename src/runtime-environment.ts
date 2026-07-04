export interface RuntimeEnvironment {
  platform: NodeJS.Platform;
  label: string;
  pathStyle: string;
  shellExecution: string;
  guidance: string;
}

export function runtimeEnvironment(platform: NodeJS.Platform = process.platform): RuntimeEnvironment {
  if (platform === "win32") {
    return {
      platform,
      label: "Windows",
      pathStyle: "Windows paths such as D:\\workplace\\project",
      shellExecution: "PowerShell launches Git Bash with bash -lc from the resolved workspace directory.",
      guidance:
        "Use the bash tool's workingDirectory parameter for directory changes. Do not generate Linux cd prefixes such as /d/... or /d/D/... for Windows workspaces. Install Git for Windows so DevSpace avoids WSL bash under service accounts.",
    };
  }

  return {
    platform,
    label: platform === "darwin" ? "macOS" : "Linux/Unix",
    pathStyle: "POSIX paths such as /home/user/project",
    shellExecution: "Commands run through the host POSIX shell.",
    guidance: "Use POSIX paths for workspace-relative command execution.",
  };
}

export function runtimeEnvironmentInstruction(environment = runtimeEnvironment()): string {
  return [
    `Runtime environment: ${environment.label} (${environment.platform}).`,
    `Path style: ${environment.pathStyle}.`,
    `Shell execution: ${environment.shellExecution}`,
    environment.guidance,
  ].join(" ");
}
