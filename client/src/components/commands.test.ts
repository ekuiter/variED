import commands from './commands';

describe('feature-model file commands', () => {
    it('closes the requested model through the existing leave request', () => {
        const artifactPath = {project: 'Examples', artifact: 'Car'};
        const onLeaveRequest = jest.fn(() => Promise.resolve());
        const command = commands.featureDiagram.closeArtifact(artifactPath, onLeaveRequest);

        command.onClick();

        expect(command.text).toBe('Close feature model');
        expect(onLeaveRequest).toHaveBeenCalledWith({artifactPath});
    });
});
