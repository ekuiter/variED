import React from 'react';
import {Icon, Link, PrimaryButton} from '@fluentui/react';
import {ArtifactPath, OverlayType} from '../types';
import {OnShowOverlayFunction} from '../store/types';
import {redirectToArtifactPath} from '../router';
import constants from '../constants';

interface Props {
    artifactPaths: ArtifactPath[],
    onShowOverlay: OnShowOverlayFunction
}

export const HOME_ARTIFACT_LIMIT = 5;

export function groupArtifactsByProject(artifactPaths: ArtifactPath[]): Array<[string, ArtifactPath[]]> {
    const projects = new Map<string, ArtifactPath[]>();
    artifactPaths.forEach(artifactPath => projects.set(
        artifactPath.project,
        [...(projects.get(artifactPath.project) || []), artifactPath]));
    return Array.from(projects.entries()).sort(([a], [b]) => a.localeCompare(b));
}

const HomePage = ({artifactPaths, onShowOverlay}: Props) => (
    <main className="homePage">
        <section className="homePageHero">
            <div>
                <p className="eyebrow">Feature modeling, in the browser</p>
                <h1>Welcome to variED</h1>
                <p>Open, edit, and analyze feature models with a lightweight visual editor.</p>
                <div className="homePageActions">
                    <PrimaryButton
                        iconProps={{iconName: 'PageAdd'}}
                        text="Create feature model"
                        onClick={() => onShowOverlay({overlay: OverlayType.addArtifactPanel, overlayProps: {}})}/>
                    <nav className="homePageResources" aria-label="Project resources">
                        <Link href={constants.overlays.aboutPanel.documentationUri} target="_blank">
                            Documentation
                        </Link>
                        <Link href={constants.overlays.aboutPanel.readmeUri} target="_blank">
                            README
                        </Link>
                    </nav>
                </div>
            </div>
        </section>
        <section className="homePageModels" aria-labelledby="feature-models-heading">
            <div className="homePageSectionHeading">
                <div>
                    <p className="eyebrow">Workspace</p>
                    <h2 id="feature-models-heading">Feature models</h2>
                </div>
                <Link onClick={() => onShowOverlay({overlay: OverlayType.commandPalette, overlayProps: {}})}>
                    Open command palette
                </Link>
            </div>
            <div className="projectGrid">
                {groupArtifactsByProject(artifactPaths).map(([project, artifacts]) => (
                    <article className="projectCard" key={project}>
                        <div className="projectCardTitle">
                            <Icon iconName="FabricFolder"/>
                            <h3>{project}</h3>
                            <span>{artifacts.length}</span>
                        </div>
                        <ul>
                            {artifacts.slice(0, HOME_ARTIFACT_LIMIT).map(artifactPath => (
                                <li key={artifactPath.artifact}>
                                    <Link onClick={() => redirectToArtifactPath(artifactPath)}>
                                        <Icon iconName="Page"/> {artifactPath.artifact}
                                    </Link>
                                </li>
                            ))}
                            {artifacts.length > HOME_ARTIFACT_LIMIT && <li className="projectCardOverflow">
                                <Link onClick={() => onShowOverlay({
                                    overlay: OverlayType.commandPalette,
                                    overlayProps: {commandPaletteProject: project}
                                })}>+{artifacts.length - HOME_ARTIFACT_LIMIT} more…</Link>
                            </li>}
                        </ul>
                    </article>
                ))}
            </div>
        </section>
    </main>
);

export default HomePage;
