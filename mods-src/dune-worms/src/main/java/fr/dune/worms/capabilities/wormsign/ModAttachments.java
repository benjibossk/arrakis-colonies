package fr.dune.worms.capabilities.wormsign;

import fr.dune.worms.DuneWorms;
import java.util.function.Supplier;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.neoforged.neoforge.attachment.AttachmentType;
import net.neoforged.neoforge.attachment.IAttachmentHolder;
import net.neoforged.neoforge.attachment.IAttachmentSerializer;
import net.neoforged.neoforge.registries.DeferredRegister;
import net.neoforged.neoforge.registries.NeoForgeRegistries;

public class ModAttachments {
    public static final DeferredRegister<AttachmentType<?>> ATTACHMENTS =
            DeferredRegister.create(NeoForgeRegistries.Keys.ATTACHMENT_TYPES, DuneWorms.MODID);

    /** Worm sign of a player: how much noise they have made on the sand. */
    public static final Supplier<AttachmentType<WormSign>> WORM_SIGN = ATTACHMENTS.register("worm_sign",
            () -> AttachmentType.builder(WormSign::new).serialize(new Serializer()).build());

    private static final class Serializer implements IAttachmentSerializer<CompoundTag, WormSign> {
        @Override
        public WormSign read(IAttachmentHolder holder, CompoundTag tag, HolderLookup.Provider provider) {
            WormSign sign = new WormSign();
            sign.loadNBTData(tag);
            return sign;
        }

        @Override
        public CompoundTag write(WormSign sign, HolderLookup.Provider provider) {
            CompoundTag tag = new CompoundTag();
            sign.saveNBTData(tag);
            return tag;
        }
    }
}
