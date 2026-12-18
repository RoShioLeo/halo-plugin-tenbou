package cloud.lemonslice.tenbou;

import org.springframework.stereotype.Component;
import run.halo.app.plugin.BasePlugin;
import run.halo.app.plugin.PluginContext;

@Component
public final class TenbouPlugin extends BasePlugin {
    public TenbouPlugin(PluginContext context) {
        super(context);
    }
}
